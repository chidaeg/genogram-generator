// HUG 風 QuickAdd: 選択中の人物の周囲に「父/母/配偶者/息子/娘/兄弟/姉妹」ボタンを
// 表示し、1クリックで人物＋関係＋初期配置を同時に生成する（入力速度の核心）。
import { useState } from 'react';
import type { GenogramDocument, Person, Sex } from '../../domain/types';
import { HALF } from '../../domain/geometry';
import {
  addChild,
  addParent,
  addSibling,
  addSpouse,
  findParentUnion,
  findPartnerUnions,
} from '../../domain/operations';
import { useDocumentStore } from '../../store/documentStore';
import { useUiStore } from '../../store/uiStore';

interface ButtonDef {
  label: string;
  x: number;
  y: number;
  disabled?: boolean;
  onClick: () => void;
}

function QuickButton({ def }: { def: ButtonDef }) {
  const w = def.label.length * 13 + 14;
  return (
    <g
      transform={`translate(${def.x} ${def.y})`}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (!def.disabled) def.onClick();
      }}
      style={{ cursor: def.disabled ? 'default' : 'pointer' }}
      opacity={def.disabled ? 0.35 : 1}
    >
      <rect
        x={-w / 2}
        y={-11}
        width={w}
        height={22}
        rx={11}
        fill={def.disabled ? '#e2e8f0' : '#2563eb'}
        stroke="#fff"
        strokeWidth={1.5}
      />
      <text
        textAnchor="middle"
        y={4.5}
        fontSize={12}
        fontFamily="sans-serif"
        fill={def.disabled ? '#64748b' : '#fff'}
      >
        {def.label}
      </text>
    </g>
  );
}

export interface QuickAddOverlayProps {
  person: Person;
  doc: GenogramDocument;
}

export function QuickAddOverlay({ person, doc }: QuickAddOverlayProps) {
  const updateDoc = useDocumentStore((s) => s.updateDoc);
  const select = useUiStore((s) => s.select);
  const [childChooser, setChildChooser] = useState<Sex | null>(null);
  const pos = person.position;
  if (!pos) return null;

  const parentUnion = findParentUnion(doc, person.id);
  const hasBothParents = parentUnion?.partnerIds.length === 2;
  const partnerUnions = findPartnerUnions(doc, person.id);

  const commit = (result: { doc: GenogramDocument; personId: string | null }) => {
    if (result.doc !== doc) {
      updateDoc(() => result.doc);
      if (result.personId) select({ kind: 'person', id: result.personId });
    }
  };

  const addChildWithSex = (sex: Sex) => {
    if (partnerUnions.length > 1) {
      setChildChooser(sex); // どの関係の子か選ばせる
      return;
    }
    commit(addChild(doc, person.id, sex));
  };

  const personName = (id: string) =>
    doc.persons.find((p) => p.id === id)?.name || '(無名)';

  const buttons: ButtonDef[] = [
    {
      label: '父',
      x: -34,
      y: -HALF - 32,
      disabled: hasBothParents,
      onClick: () => commit(addParent(doc, person.id, 'male')),
    },
    {
      label: '母',
      x: 34,
      y: -HALF - 32,
      disabled: hasBothParents,
      onClick: () => commit(addParent(doc, person.id, 'female')),
    },
    {
      label: '配偶者',
      x: HALF + 62,
      y: 0,
      onClick: () => commit(addSpouse(doc, person.id)),
    },
    { label: '息子', x: -38, y: HALF + 56, onClick: () => addChildWithSex('male') },
    { label: '娘', x: 32, y: HALF + 56, onClick: () => addChildWithSex('female') },
    {
      label: '兄弟',
      x: -HALF - 56,
      y: -16,
      onClick: () => commit(addSibling(doc, person.id, 'male')),
    },
    {
      label: '姉妹',
      x: -HALF - 56,
      y: 16,
      onClick: () => commit(addSibling(doc, person.id, 'female')),
    },
  ];

  return (
    <g transform={`translate(${pos.x} ${pos.y})`} data-ui="true">
      {buttons.map((b) => (
        <QuickButton key={b.label} def={b} />
      ))}
      {childChooser && (
        <g transform={`translate(0 ${HALF + 86})`}>
          <rect
            x={-110}
            y={-14}
            width={220}
            height={partnerUnions.length * 26 + 22}
            rx={8}
            fill="#fff"
            stroke="#94a3b8"
          />
          <text textAnchor="middle" y={2} fontSize={11} fontFamily="sans-serif" fill="#64748b">
            どの関係の子どもですか？
          </text>
          {partnerUnions.map((u, i) => {
            const otherId = (u.partnerIds as string[]).find((id) => id !== person.id);
            const label = otherId ? `${personName(otherId)}との子` : '単親の子';
            return (
              <g
                key={u.id}
                transform={`translate(0 ${20 + i * 26})`}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  commit(addChild(doc, person.id, childChooser, u.id));
                  setChildChooser(null);
                }}
                style={{ cursor: 'pointer' }}
              >
                <rect x={-95} y={-11} width={190} height={22} rx={6} fill="#eff6ff" stroke="#bfdbfe" />
                <text textAnchor="middle" y={4} fontSize={11} fontFamily="sans-serif" fill="#1d4ed8">
                  {label}
                </text>
              </g>
            );
          })}
        </g>
      )}
    </g>
  );
}
