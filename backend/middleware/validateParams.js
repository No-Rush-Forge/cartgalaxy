const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isValidUUID = (value) => UUID_REGEX.test(String(value || "").trim());

export const validateUuidParam = (paramName) => (req, res, next, value) => {
  if (!isValidUUID(value)) {
    return res.status(400).json({
      success: false,
      message: `Invalid ${paramName}.`,
    });
  }
  return next();
};

const MAX_PG_INT = 2147483647;

export const validateIntParam = (paramName) => (req, res, next, value) => {
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0 || num > MAX_PG_INT) {
    return res.status(400).json({
      success: false,
      message: `Invalid ${paramName}.`,
    });
  }
  return next();
};
