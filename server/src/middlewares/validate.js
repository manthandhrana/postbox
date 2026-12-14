// validate(schema) parses req.body with a zod schema and replaces it with the cleaned result.
export const validate = (schema) => (req, _res, next) => {
  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) return next(parsed.error);
  req.body = parsed.data;
  next();
};
