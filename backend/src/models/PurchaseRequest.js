const mongoose = require('mongoose');
const { REQUEST_STATUS, REQUEST_PRIORITY } = require('../utils/constants');

const requestItemSchema = new mongoose.Schema(
  {
    itemName: {
      type: String,
      required: [true, 'Item name is required'],
      trim: true,
      minlength: [2, 'Item name must be at least 2 characters'],
      maxlength: [150, 'Item name cannot exceed 150 characters']
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Category is required']
    },
    quantity: {
      type: Number,
      required: [true, 'Quantity is required'],
      min: [1, 'Quantity must be at least 1'],
      validate: {
        validator: Number.isInteger,
        message: 'Quantity must be an integer'
      }
    },
    unitPricePaise: {
      type: Number,
      required: [true, 'Unit price is required'],
      min: [1, 'Unit price must be positive'],
      validate: {
        validator: Number.isInteger,
        message: 'Unit price must be stored in integer minor units (paise)'
      }
    },
    lineTotalPaise: {
      type: Number,
      required: true,
      min: [1, 'Line total must be positive'],
      validate: {
        validator: Number.isInteger,
        message: 'Line total must be an integer'
      }
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [300, 'Notes cannot exceed 300 characters'],
      default: ''
    }
  },
  { _id: true }
);

const reviewHistorySchema = new mongoose.Schema(
  {
    action: {
      type: String,
      required: true,
      enum: ['CREATED', 'UPDATED', 'SUBMITTED', 'APPROVED', 'REJECTED', 'ORDERED', 'COMPLETED', 'CANCELLED']
    },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    actorRole: {
      type: String,
      required: true
    },
    comment: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: ''
    },
    reason: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: ''
    },
    timestamp: {
      type: Date,
      default: Date.now
    }
  },
  { _id: false }
);

const purchaseRequestSchema = new mongoose.Schema(
  {
    requestNumber: {
      type: String,
      required: true,
      unique: true
    },
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: true,
      index: true
    },
    items: {
      type: [requestItemSchema],
      validate: {
        validator: (items) => Array.isArray(items) && items.length >= 1,
        message: 'Purchase request must contain at least one item'
      }
    },
    estimatedTotalPaise: {
      type: Number,
      required: true,
      min: [1, 'Estimated total must be positive'],
      validate: {
        validator: Number.isInteger,
        message: 'Estimated total must be an integer in paise'
      }
    },
    justification: {
      type: String,
      required: [true, 'Justification is required'],
      trim: true,
      minlength: [5, 'Justification must be at least 5 characters'],
      maxlength: [1000, 'Justification cannot exceed 1000 characters']
    },
    priority: {
      type: String,
      enum: Object.values(REQUEST_PRIORITY),
      default: REQUEST_PRIORITY.MEDIUM
    },
    requiredDate: {
      type: Date,
      required: [true, 'Required delivery date is required']
    },
    status: {
      type: String,
      enum: Object.values(REQUEST_STATUS),
      default: REQUEST_STATUS.DRAFT,
      index: true
    },
    submittedAt: {
      type: Date,
      default: null
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    reviewedAt: {
      type: Date,
      default: null
    },
    reviewComment: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: ''
    },
    rejectionReason: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: ''
    },
    reviewHistory: {
      type: [reviewHistorySchema],
      default: []
    },
    purchaseOrder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PurchaseOrder',
      default: null
    }
  },
  {
    timestamps: true
  }
);

purchaseRequestSchema.index({ employee: 1, status: 1, createdAt: -1 });
purchaseRequestSchema.index({ department: 1, status: 1, createdAt: -1 });
purchaseRequestSchema.index({ status: 1, priority: 1, createdAt: -1 });

module.exports = mongoose.model('PurchaseRequest', purchaseRequestSchema);
