import mongoose from 'mongoose';
import { ACTIVITY_ENTITY_TYPES } from '../constants/enums.js';

const activitySchema = new mongoose.Schema(
  {
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'Activity must belong to a project'],
    },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Activity actor is required'],
    },
    action: {
      type: String,
      required: [true, 'Activity action is required'],
      trim: true,
      minlength: [2, 'Activity action must be at least 2 characters long'],
      maxlength: [100, 'Activity action cannot exceed 100 characters'],
    },
    entityType: {
      type: String,
      required: [true, 'Entity type is required'],
      enum: {
        values: Object.values(ACTIVITY_ENTITY_TYPES),
        message: 'Invalid entity type: {VALUE}',
      },
    },
    entityId: {
      type: mongoose.Schema.Types.ObjectId,
      required: [true, 'Entity ID is required'],
    },
    previousValue: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    newValue: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    details: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

activitySchema.index({ project: 1, createdAt: -1 });
activitySchema.index({ project: 1, entityType: 1, createdAt: -1 });
activitySchema.index({ project: 1, action: 1, createdAt: -1 });
activitySchema.index({ actor: 1 });
activitySchema.index({ entityType: 1, entityId: 1 });

export const Activity = mongoose.model('Activity', activitySchema);
export default Activity;
