// Zod スキーマ。types.ts の型と1対1対応させ、JSON 読込・将来の LLM 出力の
// 検証を単一ソースで行う。
import { z } from 'zod';
import type { GenogramDocument } from './types';

const vec2Schema = z.object({ x: z.number(), y: z.number() });

export const personSchema = z.object({
  id: z.string().min(1),
  name: z.string().optional(),
  sex: z.enum(['male', 'female', 'unknown']),
  isIP: z.boolean().optional(),
  birthYear: z.number().int().optional(),
  age: z.number().int().min(0).max(150).optional(),
  lifeStatus: z
    .enum(['alive', 'deceased', 'pregnancy', 'miscarriage', 'stillbirth'])
    .optional(),
  deathYear: z.number().int().optional(),
  note: z.string().optional(),
  position: vec2Schema.optional(),
});

export const childLinkSchema = z.object({
  personId: z.string().min(1),
  relation: z.enum(['biological', 'adopted', 'foster']),
  twinGroup: z.string().optional(),
});

export const unionSchema = z.object({
  id: z.string().min(1),
  partnerIds: z.union([
    z.tuple([z.string().min(1)]),
    z.tuple([z.string().min(1), z.string().min(1)]),
  ]),
  status: z.enum([
    'married',
    'divorced',
    'separated',
    'cohabiting',
    'engaged',
    'unknown',
  ]),
  startYear: z.number().int().optional(),
  endYear: z.number().int().optional(),
  children: z.array(childLinkSchema),
});

export const householdSchema = z.object({
  id: z.string().min(1),
  memberIds: z.array(z.string().min(1)),
  label: z.string().optional(),
  padding: z.number().optional(),
});

export const resourceSchema = z.object({
  id: z.string().min(1),
  label: z.string(),
  category: z
    .enum([
      'medical',
      'school',
      'work',
      'government',
      'welfare',
      'friend',
      'relative',
      'community',
      'other',
    ])
    .optional(),
  note: z.string().optional(),
  position: vec2Schema.optional(),
  radius: z.number().positive().optional(),
});

const endpointRefSchema = z.object({
  kind: z.enum(['person', 'household', 'resource']),
  id: z.string().min(1),
});

export const ecoLinkSchema = z.object({
  id: z.string().min(1),
  from: endpointRefSchema,
  to: endpointRefSchema,
  quality: z.enum(['strong', 'weak', 'stressful', 'tenuous']),
  direction: z.enum(['none', 'forward', 'backward', 'both']),
  label: z.string().optional(),
});

export const socioItemSchema = z.object({
  id: z.string().min(1),
  label: z.string(),
  quadrant: z.enum(['welfare', 'family', 'medical', 'community']),
  quality: z.enum(['strong', 'weak', 'stressful', 'tenuous']),
  direction: z.enum(['none', 'forward', 'backward', 'both']),
  linkLabel: z.string().optional(),
  note: z.string().optional(),
  position: vec2Schema.optional(),
});

export const sociogramSchema = z.object({
  items: z.array(socioItemSchema),
});

export const documentSchema = z.object({
  version: z.literal(1),
  meta: z.object({
    title: z.string(),
    createdAt: z.string(),
    updatedAt: z.string(),
    memo: z.string().optional(),
  }),
  persons: z.array(personSchema),
  unions: z.array(unionSchema),
  households: z.array(householdSchema),
  ecomap: z.object({
    resources: z.array(resourceSchema),
    links: z.array(ecoLinkSchema),
  }),
  sociogram: sociogramSchema.optional(),
  display: z
    .object({
      fontScale: z.number().min(0.5).max(2).optional(),
      colorMode: z.enum(['color', 'mono']).optional(),
    })
    .optional(),
  view: z.object({ pan: vec2Schema, zoom: z.number().positive() }).optional(),
});

// スキーマと型のずれをコンパイル時に検出する
type SchemaDocument = z.infer<typeof documentSchema>;
const _typeCheck: SchemaDocument extends GenogramDocument
  ? GenogramDocument extends SchemaDocument
    ? true
    : never
  : never = true;
void _typeCheck;
