// SVG キャンバス統合点: パン/ズーム、ノードドラッグ、ツール処理、選択。
// 座標変換はここに集約し、生の clientX/Y を他所で使わない（規約）。
// ドラッグ中はドキュメントを直接更新せず表示用オーバーライドを使い、
// pointerup で1回だけ commit する（Undo 1回でドラッグ全体が戻る）。
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Vec2 } from '../../domain/types';
import { HALF, personMap, socioFontScaleOf } from '../../domain/geometry';
import {
  addEcoLink,
  addFreePerson,
  addResource,
  moveSocioItem,
} from '../../domain/operations';
import { fontScaleOf, isMonochrome, socioItems } from '../../domain/types';
import { useDocumentStore } from '../../store/documentStore';
import { useUiStore, type Selection } from '../../store/uiStore';
import { PersonNode } from './PersonNode';
import { UnionEdge } from './UnionEdge';
import { ChildEdges } from './ChildEdges';
import { HouseholdFrame } from './HouseholdFrame';
import { ResourceNode } from './ResourceNode';
import { EcoLinkEdge } from './EcoLinkEdge';
import { QuickAddOverlay } from './QuickAddOverlay';
import { SociogramFrame } from './SociogramFrame';
import { SocioItemNode } from './SocioItemNode';

const GRID = 10;
const snap = (v: number) => Math.round(v / GRID) * GRID;

type DragState =
  | {
      type: 'node';
      kind: 'person' | 'resource' | 'socioitem';
      id: string;
      grab: Vec2; // ワールド座標でのつかみ位置とノード中心の差
      moved: boolean;
    }
  | { type: 'pan'; startClient: Vec2; startPan: Vec2; moved: boolean };

type NodeRef = Exclude<Selection, null>;

export function EditorCanvas() {
  const doc = useDocumentStore((s) => s.doc);
  const updateDoc = useDocumentStore((s) => s.updateDoc);
  const mode = useUiStore((s) => s.mode);
  const tool = useUiStore((s) => s.tool);
  const selection = useUiStore((s) => s.selection);
  const dimGenogram = useUiStore((s) => s.dimGenogram);
  const pan = useUiStore((s) => s.pan);
  const zoom = useUiStore((s) => s.zoom);
  const linkFrom = useUiStore((s) => s.linkFrom);
  const householdDraft = useUiStore((s) => s.householdDraft);
  const editing = useUiStore((s) => s.editing);
  const select = useUiStore((s) => s.select);
  const setTool = useUiStore((s) => s.setTool);
  const setPanZoom = useUiStore((s) => s.setPanZoom);
  const setLinkFrom = useUiStore((s) => s.setLinkFrom);
  const toggleHouseholdMember = useUiStore((s) => s.toggleHouseholdMember);
  const setEditing = useUiStore((s) => s.setEditing);

  const svgRef = useRef<SVGSVGElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const [dragPos, setDragPos] = useState<{
    kind: 'person' | 'resource' | 'socioitem';
    id: string;
    pos: Vec2;
  } | null>(null);

  // ドラッグ中の表示用ドキュメント（commit 前のプレビュー）
  const renderDoc = useMemo(() => {
    if (!dragPos) return doc;
    if (dragPos.kind === 'person') {
      return {
        ...doc,
        persons: doc.persons.map((p) =>
          p.id === dragPos.id ? { ...p, position: dragPos.pos } : p,
        ),
      };
    }
    if (dragPos.kind === 'socioitem') {
      return {
        ...doc,
        sociogram: {
          items: socioItems(doc).map((i) =>
            i.id === dragPos.id ? { ...i, position: dragPos.pos } : i,
          ),
        },
      };
    }
    return {
      ...doc,
      ecomap: {
        ...doc.ecomap,
        resources: doc.ecomap.resources.map((r) =>
          r.id === dragPos.id ? { ...r, position: dragPos.pos } : r,
        ),
      },
    };
  }, [doc, dragPos]);

  const pm = useMemo(() => personMap(renderDoc), [renderDoc]);
  const fontScale = fontScaleOf(renderDoc);
  const mono = isMonochrome(renderDoc);
  // 社会関係図は標準でも大きめの文字（基準倍率×スライダー値）
  const socioFontScale = socioFontScaleOf(renderDoc);

  const toWorld = (clientX: number, clientY: number): Vec2 => {
    const rect = svgRef.current!.getBoundingClientRect();
    return {
      x: (clientX - rect.left - pan.x) / zoom,
      y: (clientY - rect.top - pan.y) / zoom,
    };
  };

  // ホイールズーム（React の onWheel は passive のため native で登録）
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const { pan: curPan, zoom: curZoom, setPanZoom: apply } = useUiStore.getState();
      const rect = svg.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
      const newZoom = Math.min(3, Math.max(0.2, curZoom * factor));
      const wx = (sx - curPan.x) / curZoom;
      const wy = (sy - curPan.y) / curZoom;
      apply({ x: sx - wx * newZoom, y: sy - wy * newZoom }, newZoom);
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, []);

  const handleBackgroundPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 && e.button !== 1) return;
    const w = toWorld(e.clientX, e.clientY);

    if (tool === 'person' && e.button === 0) {
      const result = addFreePerson(doc, { x: snap(w.x), y: snap(w.y) });
      updateDoc(() => result.doc);
      select({ kind: 'person', id: result.personId });
      setTool('select');
      return;
    }
    if (tool === 'resource' && e.button === 0) {
      const result = addResource(doc, { x: snap(w.x), y: snap(w.y) });
      updateDoc(() => result.doc);
      select({ kind: 'resource', id: result.resourceId });
      setEditing({ kind: 'resource', id: result.resourceId });
      setTool('select');
      return;
    }
    if (tool === 'link') {
      setLinkFrom(null);
      return;
    }

    dragRef.current = {
      type: 'pan',
      startClient: { x: e.clientX, y: e.clientY },
      startPan: pan,
      moved: false,
    };
    svgRef.current?.setPointerCapture(e.pointerId);
  };

  const handleNodePointerDown = (e: React.PointerEvent, ref: NodeRef) => {
    if (e.button !== 0) return;
    e.stopPropagation();

    if (tool === 'household' && ref.kind === 'person') {
      toggleHouseholdMember(ref.id);
      return;
    }
    if (
      tool === 'link' &&
      (ref.kind === 'person' || ref.kind === 'resource' || ref.kind === 'household')
    ) {
      const endpoint = { kind: ref.kind, id: ref.id } as const;
      if (!linkFrom) {
        setLinkFrom(endpoint);
      } else {
        const result = addEcoLink(doc, linkFrom, endpoint);
        updateDoc(() => result.doc);
        if (result.linkId) select({ kind: 'ecolink', id: result.linkId });
        setLinkFrom(null);
        setTool('select');
      }
      return;
    }
    if (tool !== 'select') return;

    select(ref);
    if (ref.kind === 'person' || ref.kind === 'resource' || ref.kind === 'socioitem') {
      const node =
        ref.kind === 'person'
          ? doc.persons.find((p) => p.id === ref.id)
          : ref.kind === 'resource'
            ? doc.ecomap.resources.find((r) => r.id === ref.id)
            : socioItems(doc).find((i) => i.id === ref.id);
      const posNow = node?.position;
      if (!posNow) return;
      const w = toWorld(e.clientX, e.clientY);
      dragRef.current = {
        type: 'node',
        kind: ref.kind,
        id: ref.id,
        grab: { x: w.x - posNow.x, y: w.y - posNow.y },
        moved: false,
      };
      svgRef.current?.setPointerCapture(e.pointerId);
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    if (drag.type === 'pan') {
      const dx = e.clientX - drag.startClient.x;
      const dy = e.clientY - drag.startClient.y;
      if (Math.abs(dx) + Math.abs(dy) > 2) drag.moved = true;
      setPanZoom({ x: drag.startPan.x + dx, y: drag.startPan.y + dy }, zoom);
      return;
    }
    const w = toWorld(e.clientX, e.clientY);
    drag.moved = true;
    setDragPos({
      kind: drag.kind,
      id: drag.id,
      pos: { x: snap(w.x - drag.grab.x), y: snap(w.y - drag.grab.y) },
    });
  };

  const handlePointerUp = () => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag) return;
    if (drag.type === 'pan') {
      if (!drag.moved) {
        // 背景クリック＝選択解除
        select(null);
        setLinkFrom(null);
        setEditing(null);
      }
      return;
    }
    if (drag.moved && dragPos) {
      const { kind, id, pos } = dragPos;
      updateDoc((d) => {
        if (kind === 'person') {
          return {
            ...d,
            persons: d.persons.map((p) => (p.id === id ? { ...p, position: pos } : p)),
          };
        }
        // 社会関係図の項目は軸をまたぐと象限も更新される
        if (kind === 'socioitem') return moveSocioItem(d, id, pos);
        return {
          ...d,
          ecomap: {
            ...d.ecomap,
            resources: d.ecomap.resources.map((r) =>
              r.id === id ? { ...r, position: pos } : r,
            ),
          },
        };
      });
    }
    setDragPos(null);
  };

  const selectedPerson =
    selection?.kind === 'person'
      ? renderDoc.persons.find((p) => p.id === selection.id)
      : undefined;

  const editingNode = editing
    ? editing.kind === 'person'
      ? renderDoc.persons.find((p) => p.id === editing.id)
      : editing.kind === 'resource'
        ? renderDoc.ecomap.resources.find((r) => r.id === editing.id)
        : socioItems(renderDoc).find((i) => i.id === editing.id)
    : undefined;

  const commitInlineEdit = (value: string) => {
    if (!editing) return;
    const trimmed = value.trim();
    updateDoc((d) => {
      if (editing.kind === 'person') {
        return {
          ...d,
          persons: d.persons.map((p) =>
            p.id === editing.id ? { ...p, name: trimmed || undefined } : p,
          ),
        };
      }
      if (editing.kind === 'socioitem') {
        return {
          ...d,
          sociogram: {
            items: socioItems(d).map((i) =>
              i.id === editing.id ? { ...i, label: trimmed || i.label } : i,
            ),
          },
        };
      }
      return {
        ...d,
        ecomap: {
          ...d.ecomap,
          resources: d.ecomap.resources.map((r) =>
            r.id === editing.id ? { ...r, label: trimmed || r.label } : r,
          ),
        },
      };
    });
    setEditing(null);
  };

  const linkFromShape = linkFrom
    ? linkFrom.kind === 'person'
      ? renderDoc.persons.find((p) => p.id === linkFrom.id)?.position
      : linkFrom.kind === 'resource'
        ? renderDoc.ecomap.resources.find((r) => r.id === linkFrom.id)?.position
        : undefined
    : undefined;

  const cursor =
    tool === 'person' || tool === 'resource'
      ? 'crosshair'
      : tool === 'link' || tool === 'household'
        ? 'cell'
        : 'default';

  return (
    <svg
      ref={svgRef}
      style={{ width: '100%', height: '100%', display: 'block', background: '#fafafa', cursor, touchAction: 'none' }}
      onPointerDown={handleBackgroundPointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
    >
      <defs>
        <marker
          id="eco-arrow"
          viewBox="0 0 10 10"
          refX={9}
          refY={5}
          markerWidth={8}
          markerHeight={8}
          orient="auto-start-reverse"
        >
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#475569" />
        </marker>
        <marker
          id="eco-arrow-rev"
          viewBox="0 0 10 10"
          refX={9}
          refY={5}
          markerWidth={8}
          markerHeight={8}
          orient="auto-start-reverse"
        >
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#475569" />
        </marker>
        <pattern
          id="grid-dots"
          width={20 * zoom}
          height={20 * zoom}
          patternUnits="userSpaceOnUse"
          patternTransform={`translate(${pan.x} ${pan.y})`}
        >
          <circle cx={1} cy={1} r={1} fill="#d4d4d8" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#grid-dots)" pointerEvents="none" />

      <g transform={`translate(${pan.x} ${pan.y}) scale(${zoom})`} id="canvas-content">
        {/* ---- ジェノグラム層（社会関係図モードでは非表示） ---- */}
        {mode !== 'sociogram' && (
        <g opacity={mode === 'ecomap' && dimGenogram ? 0.3 : 1}>
          {renderDoc.households.map((hh) => (
            <HouseholdFrame
              key={hh.id}
              household={hh}
              persons={pm}
              selected={selection?.kind === 'household' && selection.id === hh.id}
              fontScale={fontScale}
              onSelect={(e) => handleNodePointerDown(e, { kind: 'household', id: hh.id })}
            />
          ))}
          {renderDoc.unions.map((u) => (
            <g key={u.id}>
              <UnionEdge
                union={u}
                persons={pm}
                selected={selection?.kind === 'union' && selection.id === u.id}
                fontScale={fontScale}
                onSelect={(e) => handleNodePointerDown(e, { kind: 'union', id: u.id })}
              />
              <ChildEdges
                union={u}
                persons={pm}
                selected={selection?.kind === 'union' && selection.id === u.id}
                onSelect={(e) => handleNodePointerDown(e, { kind: 'union', id: u.id })}
              />
            </g>
          ))}
          {renderDoc.persons.map((p) => (
            <PersonNode
              key={p.id}
              person={p}
              selected={selection?.kind === 'person' && selection.id === p.id}
              inHouseholdDraft={!!householdDraft?.includes(p.id)}
              fontScale={fontScale}
              onPointerDown={(e) => handleNodePointerDown(e, { kind: 'person', id: p.id })}
              onDoubleClick={() => setEditing({ kind: 'person', id: p.id })}
            />
          ))}
        </g>
        )}

        {/* ---- エコマップ層 ---- */}
        {mode === 'ecomap' && (
          <g>
            {renderDoc.ecomap.links.map((l) => (
              <EcoLinkEdge
                key={l.id}
                link={l}
                doc={renderDoc}
                selected={selection?.kind === 'ecolink' && selection.id === l.id}
                fontScale={fontScale}
                onSelect={(e) => handleNodePointerDown(e, { kind: 'ecolink', id: l.id })}
              />
            ))}
            {renderDoc.ecomap.resources.map((r) => (
              <ResourceNode
                key={r.id}
                resource={r}
                selected={selection?.kind === 'resource' && selection.id === r.id}
                fontScale={fontScale}
                mono={mono}
                onPointerDown={(e) => handleNodePointerDown(e, { kind: 'resource', id: r.id })}
                onDoubleClick={() => setEditing({ kind: 'resource', id: r.id })}
              />
            ))}
          </g>
        )}

        {/* ---- 社会関係図層（計画相談・基本情報用の四象限図） ---- */}
        {mode === 'sociogram' && (
          <g>
            <SociogramFrame doc={renderDoc} fontScale={socioFontScale} mono={mono} />
            {socioItems(renderDoc).map((item) => (
              <SocioItemNode
                key={item.id}
                item={item}
                selected={selection?.kind === 'socioitem' && selection.id === item.id}
                fontScale={socioFontScale}
                mono={mono}
                onPointerDown={(e) =>
                  handleNodePointerDown(e, { kind: 'socioitem', id: item.id })
                }
                onDoubleClick={() => setEditing({ kind: 'socioitem', id: item.id })}
              />
            ))}
          </g>
        )}

        {/* ---- UI オーバーレイ（エクスポート対象外） ---- */}
        {linkFromShape && (
          <circle
            cx={linkFromShape.x}
            cy={linkFromShape.y}
            r={HALF + 14}
            fill="none"
            stroke="#f59e0b"
            strokeWidth={3}
            strokeDasharray="4 4"
            data-ui="true"
          />
        )}
        {mode === 'genogram' &&
          tool === 'select' &&
          selectedPerson &&
          !dragPos &&
          !editing && <QuickAddOverlay person={selectedPerson} doc={renderDoc} />}

        {editing && editingNode && 'position' in editingNode && editingNode.position && (
          <foreignObject
            x={editingNode.position.x - 70}
            y={
              editing.kind === 'person'
                ? editingNode.position.y + HALF + 4
                : editingNode.position.y - 14
            }
            width={140}
            height={30}
            data-ui="true"
          >
            <input
              autoFocus
              // 「新しい資源」等の初期値を全選択し、入力でそのまま置き換えられるように
              onFocus={(e) => e.currentTarget.select()}
              defaultValue={
                editing.kind === 'person'
                  ? (editingNode as { name?: string }).name ?? ''
                  : (editingNode as { label: string }).label
              }
              placeholder={editing.kind === 'person' ? '氏名' : '資源名'}
              style={{
                width: '100%',
                boxSizing: 'border-box',
                fontSize: 13,
                padding: '3px 6px',
                border: '1.5px solid #2563eb',
                borderRadius: 4,
                background: '#fff',
              }}
              onPointerDown={(e) => e.stopPropagation()}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitInlineEdit(e.currentTarget.value);
                if (e.key === 'Escape') setEditing(null);
              }}
              onBlur={(e) => commitInlineEdit(e.currentTarget.value)}
            />
          </foreignObject>
        )}

      </g>
    </svg>
  );
}
