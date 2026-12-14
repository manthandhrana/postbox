import {
  listTemplates,
  getTemplate,
  createCustom,
  updateCustom,
  deleteCustom,
} from '../services/template.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';

const ID_RE = /^[a-z0-9-]+\.[a-z0-9-]+$/i;
const checkId = (id) => {
  if (!ID_RE.test(id)) throw new HttpError(400, 'Invalid template id');
  return id;
};
const mustBeCustom = (id) => {
  if (!id.startsWith('custom.')) throw new HttpError(403, 'Ready-made templates cannot be changed. Save a copy to My templates instead.');
  return id;
};

export const list = asyncHandler(async (req, res) => res.json(await listTemplates(req.mailSession.email)));

export const get = asyncHandler(async (req, res) =>
  res.json({ template: await getTemplate(req.mailSession.email, checkId(req.params.id)) }),
);

export const create = asyncHandler(async (req, res) =>
  res.status(201).json({ template: await createCustom(req.mailSession.email, req.body) }),
);

export const update = asyncHandler(async (req, res) =>
  res.json({ template: await updateCustom(req.mailSession.email, mustBeCustom(checkId(req.params.id)), req.body) }),
);

export const remove = asyncHandler(async (req, res) => {
  await deleteCustom(req.mailSession.email, mustBeCustom(checkId(req.params.id)));
  res.json({ ok: true });
});
