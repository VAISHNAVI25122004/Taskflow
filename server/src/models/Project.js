import mongoose from 'mongoose';
import {
  PROJECT_CATEGORIES,
  PROJECT_STATUSES,
  ROLES,
} from '../constants/enums.js';

const IMAGE_URL_REGEX = /^(https?:\/\/|\/)/i;

const projectMemberSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Member user reference is required'],
    },
    role: {
      type: String,
      enum: {
        values: Object.values(ROLES),
        message: 'Invalid member role: {VALUE}',
      },
      default: ROLES.TEAM_MEMBER,
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const projectSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Project title is required'],
      trim: true,
      minlength: [2, 'Project title must be at least 2 characters long'],
      maxlength: [150, 'Project title cannot exceed 150 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [2000, 'Project description cannot exceed 2000 characters'],
      default: '',
    },
    coverImage: {
      type: String,
      trim: true,
      default: '',
      validate: {
        validator: (value) => !value || IMAGE_URL_REGEX.test(value),
        message: 'Cover image must be a valid HTTP(S) URL or relative path',
      },
    },
    category: {
      type: String,
      required: [true, 'Project category is required'],
      enum: {
        values: Object.values(PROJECT_CATEGORIES),
        message: 'Invalid project category: {VALUE}',
      },
      default: PROJECT_CATEGORIES.GENERAL_BUSINESS,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Project owner is required'],
    },
    members: {
      type: [projectMemberSchema],
      default: [],
      validate: {
        validator(members) {
          const userIds = members
            .filter((member) => member?.user)
            .map((member) => member.user.toString());
          return new Set(userIds).size === userIds.length;
        },
        message: 'Project members must be unique users',
      },
    },
    startDate: {
      type: Date,
      required: [true, 'Start date is required'],
      default: Date.now,
    },
    deadline: {
      type: Date,
      default: null,
      validate: {
        validator(value) {
          if (!value || !this.startDate) return true;
          return value >= this.startDate;
        },
        message: 'Deadline must be on or after the start date',
      },
    },
    status: {
      type: String,
      enum: {
        values: Object.values(PROJECT_STATUSES),
        message: 'Invalid project status: {VALUE}',
      },
      default: PROJECT_STATUSES.PLANNING,
    },
    templateKey: {
      type: String,
      trim: true,
      default: '',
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

projectSchema.index({ owner: 1 });
projectSchema.index({ 'members.user': 1 });
projectSchema.index({ category: 1, status: 1 });
projectSchema.index({ deadline: 1 });

export const Project = mongoose.model('Project', projectSchema);
export default Project;
