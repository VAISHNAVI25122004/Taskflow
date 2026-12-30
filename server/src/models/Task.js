import mongoose from 'mongoose';
import {
  PRODUCTION_STAGES,
  TASK_PRIORITIES,
  TASK_STATUSES,
} from '../constants/enums.js';

const taskSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Task title is required'],
      trim: true,
      minlength: [2, 'Task title must be at least 2 characters long'],
      maxlength: [200, 'Task title cannot exceed 200 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [5000, 'Task description cannot exceed 5000 characters'],
      default: '',
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'Task must belong to a project'],
    },
    assignedUsers: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
      ],
      default: [],
      validate: {
        validator(users) {
          const ids = users.filter(Boolean).map((id) => id.toString());
          return new Set(ids).size === ids.length;
        },
        message: 'Assigned users must be unique',
      },
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Task creator is required'],
    },
    priority: {
      type: String,
      enum: {
        values: Object.values(TASK_PRIORITIES),
        message: 'Invalid task priority: {VALUE}',
      },
      default: TASK_PRIORITIES.MEDIUM,
    },
    status: {
      type: String,
      enum: {
        values: Object.values(TASK_STATUSES),
        message: 'Invalid task status: {VALUE}',
      },
      default: TASK_STATUSES.TODO,
    },
    stage: {
      type: String,
      enum: {
        values: [...Object.values(PRODUCTION_STAGES), null],
        message: 'Invalid production stage: {VALUE}',
      },
      default: null,
    },
    startDate: {
      type: Date,
      default: null,
    },
    dueDate: {
      type: Date,
      default: null,
      validate: {
        validator(value) {
          if (!value || !this.startDate) return true;
          return value >= this.startDate;
        },
        message: 'Due date must be on or after the start date',
      },
    },
    tags: {
      type: [
        {
          type: String,
          trim: true,
          lowercase: true,
          maxlength: [50, 'Each tag cannot exceed 50 characters'],
        },
      ],
      default: [],
      validate: {
        validator: (tags) => tags.length <= 20,
        message: 'A task cannot have more than 20 tags',
      },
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

taskSchema.index({ project: 1, status: 1 });
taskSchema.index({ project: 1, stage: 1, status: 1 });
taskSchema.index({ project: 1, priority: 1 });
taskSchema.index({ assignedUsers: 1, status: 1 });
taskSchema.index({ dueDate: 1 });
taskSchema.index({ createdBy: 1 });
taskSchema.index({ tags: 1 });

export const Task = mongoose.model('Task', taskSchema);
export default Task;
