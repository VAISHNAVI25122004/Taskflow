import mongoose from 'mongoose';
import { ApiError } from '../utils/ApiError.js';

export function validateObjectId(...paramNames) {
  const names = paramNames.length ? paramNames : ['id'];

  return (req, _res, next) => {
    for (const name of names) {
      const value = req.params[name];
      if (!value || !mongoose.Types.ObjectId.isValid(value)) {
        return next(ApiError.badRequest(`Invalid ObjectId parameter: "${name}"`));
      }
    }

    return next();
  };
}
