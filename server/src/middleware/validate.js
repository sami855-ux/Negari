import { HttpError } from "../lib/errors.js"

// Checked values land on req.input, so handlers never touch raw input.
export const validate = (schemas) => (req, _res, next) => {
  req.input = {}
  const fields = {}
  for (const [part, schema] of Object.entries(schemas)) {
    const result = schema.safeParse(req[part] ?? {})
    if (result.success) req.input[part] = result.data
    else for (const issue of result.error.issues) fields[issue.path.join(".") || part] ??= issue.message
  }
  if (Object.keys(fields).length) {
    throw new HttpError(422, "INVALID_INPUT", Object.values(fields)[0], { fields })
  }
  next()
}
