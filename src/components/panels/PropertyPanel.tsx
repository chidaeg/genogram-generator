// 右プロパティパネル。選択対象の型（人物/関係/世帯/資源/リンク）で内容を切替える。
import { nanoid } from 'nanoid';
import type {
  ChildRelation,
  EcoLink,
  GenogramDocument,
  Household,
  LifeStatus,
  Person,
  Resource,
  Sex,
  SocioItem,
  SocioQuadrant,
  Union,
  UnionStatus,
} from '../../domain/types';
import { socioItems } from '../../domain/types';
import {
  alignSiblings,
  moveChildOrder,
  removeEcoLink,
  removeHousehold,
  removePerson,
  removeResource,
  removeSocioItem,
  removeUnion,
  setSocioQuadrant,
} from '../../domain/operations';
import { CATEGORY_LABELS } from '../canvas/ResourceNode';
import { SOCIO_QUADRANT_LABELS } from '../canvas/SociogramFrame';
import { useDocumentStore } from '../../store/documentStore';
import { useUiStore } from '../../store/uiStore';

const SEX_LABELS: Record<Sex, string> = {
  male: '男性',
  female: '女性',
  unknown: '不明',
};

const LIFE_LABELS: Record<LifeStatus, string> = {
  alive: '存命',
  deceased: '死亡',
  pregnancy: '妊娠中',
  miscarriage: '流産',
  stillbirth: '死産',
};

const UNION_LABELS: Record<UnionStatus, string> = {
  married: '婚姻',
  divorced: '離婚',
  separated: '別居',
  cohabiting: '内縁・同棲',
  engaged: '婚約',
  unknown: '不明',
};

const RELATION_LABELS: Record<ChildRelation, string> = {
  biological: '実子',
  adopted: '養子',
  foster: '里子',
};

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="prop-row">
      <span className="prop-label">{label}</span>
      {children}
    </label>
  );
}

function DeleteButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button className="danger delete-btn" onClick={onClick}>
      {label}
    </button>
  );
}

function PersonForm({ person, doc }: { person: Person; doc: GenogramDocument }) {
  const updateDoc = useDocumentStore((s) => s.updateDoc);
  const select = useUiStore((s) => s.select);
  const patch = (p: Partial<Person>) =>
    updateDoc((d) => ({
      ...d,
      persons: d.persons.map((x) => (x.id === person.id ? { ...x, ...p } : x)),
    }));

  return (
    <div>
      <h3>人物</h3>
      <Row label="氏名">
        <input
          value={person.name ?? ''}
          onChange={(e) => patch({ name: e.target.value || undefined })}
          placeholder="（未入力可）"
        />
      </Row>
      <Row label="性別">
        <select
          value={person.sex}
          onChange={(e) => patch({ sex: e.target.value as Sex })}
        >
          {(Object.keys(SEX_LABELS) as Sex[]).map((s) => (
            <option key={s} value={s}>
              {SEX_LABELS[s]}
            </option>
          ))}
        </select>
      </Row>
      <Row label="年齢">
        <input
          type="number"
          min={0}
          max={150}
          value={person.age ?? ''}
          onChange={(e) =>
            patch({ age: e.target.value === '' ? undefined : Number(e.target.value) })
          }
        />
      </Row>
      <Row label="本人">
        <input
          type="checkbox"
          checked={!!person.isIP}
          onChange={(e) => {
            // 本人は1人だけ: 他の人物の isIP を外す
            const checked = e.target.checked;
            updateDoc((d) => ({
              ...d,
              persons: d.persons.map((x) =>
                x.id === person.id
                  ? { ...x, isIP: checked || undefined }
                  : checked
                    ? { ...x, isIP: undefined }
                    : x,
              ),
            }));
          }}
        />
      </Row>
      <Row label="状態">
        <select
          value={person.lifeStatus ?? 'alive'}
          onChange={(e) => patch({ lifeStatus: e.target.value as LifeStatus })}
        >
          {(Object.keys(LIFE_LABELS) as LifeStatus[]).map((s) => (
            <option key={s} value={s}>
              {LIFE_LABELS[s]}
            </option>
          ))}
        </select>
      </Row>
      {person.lifeStatus === 'deceased' && (
        <Row label="没年">
          <input
            type="number"
            value={person.deathYear ?? ''}
            onChange={(e) =>
              patch({
                deathYear: e.target.value === '' ? undefined : Number(e.target.value),
              })
            }
          />
        </Row>
      )}
      <Row label="注記">
        <input
          value={person.note ?? ''}
          onChange={(e) => patch({ note: e.target.value || undefined })}
          placeholder="疾患・職業など"
        />
      </Row>
      <DeleteButton
        label="この人物を削除"
        onClick={() => {
          updateDoc((d) => removePerson(d, person.id));
          select(null);
        }}
      />
      <p className="prop-note">
        削除すると、この人物に関わる関係線・世帯枠・エコマップの線も整理されます。
      </p>
      {doc.persons.length > 0 && null}
    </div>
  );
}

function UnionForm({ union, doc }: { union: Union; doc: GenogramDocument }) {
  const updateDoc = useDocumentStore((s) => s.updateDoc);
  const select = useUiStore((s) => s.select);
  const patch = (p: Partial<Union>) =>
    updateDoc((d) => ({
      ...d,
      unions: d.unions.map((x) => (x.id === union.id ? { ...x, ...p } : x)),
    }));
  const personName = (id: string) =>
    doc.persons.find((p) => p.id === id)?.name || '(無名)';

  const setTwinWithPrev = (index: number, twin: boolean) => {
    updateDoc((d) => ({
      ...d,
      unions: d.unions.map((u) => {
        if (u.id !== union.id) return u;
        const children = u.children.map((c, i) => {
          if (i !== index && i !== index - 1) return c;
          if (!twin) return i === index ? { ...c, twinGroup: undefined } : c;
          const groupId =
            u.children[index - 1].twinGroup ?? `tw-${nanoid(4)}`;
          return { ...c, twinGroup: groupId };
        });
        return { ...u, children };
      }),
    }));
  };

  return (
    <div>
      <h3>夫婦・パートナー関係</h3>
      <p className="prop-note">
        {(union.partnerIds as string[]).map(personName).join(' と ')}
      </p>
      <Row label="関係">
        <select
          value={union.status}
          onChange={(e) => patch({ status: e.target.value as UnionStatus })}
        >
          {(Object.keys(UNION_LABELS) as UnionStatus[]).map((s) => (
            <option key={s} value={s}>
              {UNION_LABELS[s]}
            </option>
          ))}
        </select>
      </Row>
      <Row label="開始年">
        <input
          type="number"
          value={union.startYear ?? ''}
          onChange={(e) =>
            patch({
              startYear: e.target.value === '' ? undefined : Number(e.target.value),
            })
          }
        />
      </Row>
      <Row label="終了年">
        <input
          type="number"
          value={union.endYear ?? ''}
          onChange={(e) =>
            patch({
              endYear: e.target.value === '' ? undefined : Number(e.target.value),
            })
          }
        />
      </Row>
      {union.children.length > 0 && (
        <div className="children-list">
          <h4>子ども（上から年長順）</h4>
          {union.children.map((c, i) => (
            <div key={c.personId} className="child-row">
              <span className="child-name">{personName(c.personId)}</span>
              <select
                value={c.relation}
                onChange={(e) =>
                  patch({
                    children: union.children.map((x) =>
                      x.personId === c.personId
                        ? { ...x, relation: e.target.value as ChildRelation }
                        : x,
                    ),
                  })
                }
              >
                {(Object.keys(RELATION_LABELS) as ChildRelation[]).map((r) => (
                  <option key={r} value={r}>
                    {RELATION_LABELS[r]}
                  </option>
                ))}
              </select>
              {i > 0 && (
                <label className="twin-label" title="ひとつ上の子と双子にする">
                  <input
                    type="checkbox"
                    checked={
                      !!c.twinGroup && c.twinGroup === union.children[i - 1].twinGroup
                    }
                    onChange={(e) => setTwinWithPrev(i, e.target.checked)}
                  />
                  双子
                </label>
              )}
              <button
                disabled={i === 0}
                onClick={() => updateDoc((d) => moveChildOrder(d, union.id, c.personId, -1))}
                title="年長側へ"
              >
                ↑
              </button>
              <button
                disabled={i === union.children.length - 1}
                onClick={() => updateDoc((d) => moveChildOrder(d, union.id, c.personId, 1))}
                title="年少側へ"
              >
                ↓
              </button>
            </div>
          ))}
          <button onClick={() => updateDoc((d) => alignSiblings(d, union.id))}>
            兄弟を整列
          </button>
        </div>
      )}
      <DeleteButton
        label="この関係を削除"
        onClick={() => {
          updateDoc((d) => removeUnion(d, union.id));
          select(null);
        }}
      />
      <p className="prop-note">人物は削除されず、関係線だけが消えます。</p>
    </div>
  );
}

function HouseholdForm({ household, doc }: { household: Household; doc: GenogramDocument }) {
  const updateDoc = useDocumentStore((s) => s.updateDoc);
  const select = useUiStore((s) => s.select);
  const patch = (p: Partial<Household>) =>
    updateDoc((d) => ({
      ...d,
      households: d.households.map((x) => (x.id === household.id ? { ...x, ...p } : x)),
    }));
  const personName = (id: string) =>
    doc.persons.find((p) => p.id === id)?.name || '(無名)';

  return (
    <div>
      <h3>世帯枠</h3>
      <Row label="ラベル">
        <input
          value={household.label ?? ''}
          onChange={(e) => patch({ label: e.target.value || undefined })}
        />
      </Row>
      <Row label="余白">
        <input
          type="range"
          min={10}
          max={80}
          value={household.padding ?? 26}
          onChange={(e) => patch({ padding: Number(e.target.value) })}
        />
      </Row>
      <div className="children-list">
        <h4>メンバー</h4>
        {household.memberIds.map((id) => (
          <div key={id} className="child-row">
            <span className="child-name">{personName(id)}</span>
            <button
              onClick={() =>
                patch({ memberIds: household.memberIds.filter((m) => m !== id) })
              }
            >
              外す
            </button>
          </div>
        ))}
      </div>
      <DeleteButton
        label="この枠を削除"
        onClick={() => {
          updateDoc((d) => removeHousehold(d, household.id));
          select(null);
        }}
      />
    </div>
  );
}

function ResourceForm({ resource }: { resource: Resource }) {
  const updateDoc = useDocumentStore((s) => s.updateDoc);
  const select = useUiStore((s) => s.select);
  const patch = (p: Partial<Resource>) =>
    updateDoc((d) => ({
      ...d,
      ecomap: {
        ...d.ecomap,
        resources: d.ecomap.resources.map((x) =>
          x.id === resource.id ? { ...x, ...p } : x,
        ),
      },
    }));

  return (
    <div>
      <h3>社会資源</h3>
      <Row label="名称">
        <input value={resource.label} onChange={(e) => patch({ label: e.target.value })} />
      </Row>
      <Row label="分類">
        <select
          value={resource.category ?? 'other'}
          onChange={(e) => patch({ category: e.target.value as Resource['category'] })}
        >
          {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </Row>
      <Row label="注記">
        <input
          value={resource.note ?? ''}
          onChange={(e) => patch({ note: e.target.value || undefined })}
          placeholder="週2回通所 など"
        />
      </Row>
      <Row label="大きさ">
        <input
          type="range"
          min={26}
          max={80}
          value={resource.radius ?? 40}
          onChange={(e) => patch({ radius: Number(e.target.value) })}
        />
      </Row>
      <DeleteButton
        label="この資源を削除"
        onClick={() => {
          updateDoc((d) => removeResource(d, resource.id));
          select(null);
        }}
      />
    </div>
  );
}

const QUALITY_LABELS: Record<EcoLink['quality'], string> = {
  strong: '強い関係（太実線）',
  tenuous: '希薄な関係（細実線）',
  weak: '弱い関係（点線）',
  stressful: 'ストレス関係（ギザギザ）',
};

const DIRECTION_LABELS: Record<EcoLink['direction'], string> = {
  none: 'なし',
  forward: '始点 → 終点',
  backward: '終点 → 始点',
  both: '双方向',
};

function EcoLinkForm({ link, doc }: { link: EcoLink; doc: GenogramDocument }) {
  const updateDoc = useDocumentStore((s) => s.updateDoc);
  const select = useUiStore((s) => s.select);
  const patch = (p: Partial<EcoLink>) =>
    updateDoc((d) => ({
      ...d,
      ecomap: {
        ...d.ecomap,
        links: d.ecomap.links.map((x) => (x.id === link.id ? { ...x, ...p } : x)),
      },
    }));

  const endpointName = (ep: EcoLink['from']) => {
    if (ep.kind === 'person')
      return doc.persons.find((p) => p.id === ep.id)?.name || '(無名の人物)';
    if (ep.kind === 'resource')
      return doc.ecomap.resources.find((r) => r.id === ep.id)?.label || '(資源)';
    return doc.households.find((h) => h.id === ep.id)?.label || '世帯';
  };

  return (
    <div>
      <h3>関係線</h3>
      <p className="prop-note">
        {endpointName(link.from)} — {endpointName(link.to)}
      </p>
      <Row label="関係の質">
        <select
          value={link.quality}
          onChange={(e) => patch({ quality: e.target.value as EcoLink['quality'] })}
        >
          {Object.entries(QUALITY_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </Row>
      <Row label="方向">
        <select
          value={link.direction}
          onChange={(e) => patch({ direction: e.target.value as EcoLink['direction'] })}
        >
          {Object.entries(DIRECTION_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </Row>
      <Row label="ラベル">
        <input
          value={link.label ?? ''}
          onChange={(e) => patch({ label: e.target.value || undefined })}
          placeholder="週2回通所 など"
        />
      </Row>
      <DeleteButton
        label="この線を削除"
        onClick={() => {
          updateDoc((d) => removeEcoLink(d, link.id));
          select(null);
        }}
      />
    </div>
  );
}

const SOCIO_QUADRANT_HINTS: Record<SocioQuadrant, string> = {
  welfare: '福祉（右上）',
  family: '家族（右下）',
  medical: '医療（左上）',
  community: '地域（左下）',
};

const SOCIO_DIRECTION_LABELS: Record<SocioItem['direction'], string> = {
  none: 'なし',
  forward: '本人 → 資源',
  backward: '資源 → 本人',
  both: '双方向',
};

function SocioItemForm({ item }: { item: SocioItem }) {
  const updateDoc = useDocumentStore((s) => s.updateDoc);
  const select = useUiStore((s) => s.select);
  const patch = (p: Partial<SocioItem>) =>
    updateDoc((d) => ({
      ...d,
      sociogram: {
        items: socioItems(d).map((x) => (x.id === item.id ? { ...x, ...p } : x)),
      },
    }));

  return (
    <div>
      <h3>社会資源（社会関係図）</h3>
      <Row label="名称">
        <input value={item.label} onChange={(e) => patch({ label: e.target.value })} />
      </Row>
      <Row label="象限">
        <select
          value={item.quadrant}
          onChange={(e) =>
            updateDoc((d) =>
              setSocioQuadrant(d, item.id, e.target.value as SocioQuadrant),
            )
          }
        >
          {(Object.keys(SOCIO_QUADRANT_LABELS) as SocioQuadrant[]).map((q) => (
            <option key={q} value={q}>
              {SOCIO_QUADRANT_HINTS[q]}
            </option>
          ))}
        </select>
      </Row>
      <Row label="線の種類">
        <select
          value={item.quality}
          onChange={(e) => patch({ quality: e.target.value as SocioItem['quality'] })}
        >
          {Object.entries(QUALITY_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </Row>
      <Row label="方向">
        <select
          value={item.direction}
          onChange={(e) =>
            patch({ direction: e.target.value as SocioItem['direction'] })
          }
        >
          {Object.entries(SOCIO_DIRECTION_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </Row>
      <Row label="線ラベル">
        <input
          value={item.linkLabel ?? ''}
          onChange={(e) => patch({ linkLabel: e.target.value || undefined })}
          placeholder="週2回 など"
        />
      </Row>
      <Row label="注記">
        <input
          value={item.note ?? ''}
          onChange={(e) => patch({ note: e.target.value || undefined })}
          placeholder="担当者名 など"
        />
      </Row>
      <DeleteButton
        label="この資源を削除"
        onClick={() => {
          updateDoc((d) => removeSocioItem(d, item.id));
          select(null);
        }}
      />
      <p className="prop-note">
        枠はドラッグで移動できます。軸をまたぐと象限も自動で変わります。
      </p>
    </div>
  );
}

export function PropertyPanel() {
  const doc = useDocumentStore((s) => s.doc);
  const selection = useUiStore((s) => s.selection);

  let body: React.ReactNode = (
    <div className="panel-empty">
      <h3>操作ガイド</h3>
      <ul>
        <li>「人物追加」でクリックした場所に人物を置けます</li>
        <li>人物を選択すると「父・母・配偶者・息子・娘・兄弟・姉妹」ボタンが出ます</li>
        <li>記号のダブルクリックで名前を編集できます</li>
        <li>Delete キーで選択中の要素を削除します</li>
        <li>エコマップモードで社会資源と関係線を追加できます</li>
        <li>社会関係図モードで計画相談の基本情報用の四象限図を作れます</li>
      </ul>
    </div>
  );

  if (selection) {
    switch (selection.kind) {
      case 'person': {
        const p = doc.persons.find((x) => x.id === selection.id);
        if (p) body = <PersonForm person={p} doc={doc} />;
        break;
      }
      case 'union': {
        const u = doc.unions.find((x) => x.id === selection.id);
        if (u) body = <UnionForm union={u} doc={doc} />;
        break;
      }
      case 'household': {
        const h = doc.households.find((x) => x.id === selection.id);
        if (h) body = <HouseholdForm household={h} doc={doc} />;
        break;
      }
      case 'resource': {
        const r = doc.ecomap.resources.find((x) => x.id === selection.id);
        if (r) body = <ResourceForm resource={r} />;
        break;
      }
      case 'ecolink': {
        const l = doc.ecomap.links.find((x) => x.id === selection.id);
        if (l) body = <EcoLinkForm link={l} doc={doc} />;
        break;
      }
      case 'socioitem': {
        const item = socioItems(doc).find((x) => x.id === selection.id);
        if (item) body = <SocioItemForm item={item} />;
        break;
      }
    }
  }

  return <div className="property-panel">{body}</div>;
}
