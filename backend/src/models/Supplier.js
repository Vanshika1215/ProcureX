const mongoose = require('mongoose');

const supplierSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Supplier name is required'],
      trim: true,
      minlength: [2, 'Supplier name must be at least 2 characters'],
      maxlength: [120, 'Supplier name cannot exceed 120 characters']
    },
    code: {
      type: String,
      required: [true, 'Supplier code is required'],
      unique: true,
      uppercase: true,
      trim: true,
      minlength: [2, 'Supplier code must be at least 2 characters'],
      maxlength: [30, 'Supplier code cannot exceed 30 characters']
    },
    contactPerson: {
      type: String,
      required: [true, 'Contact person is required'],
      trim: true,
      minlength: [2, 'Contact person must be at least 2 characters'],
      maxlength: [100, 'Contact person cannot exceed 100 characters']
    },
    email: {
      type: String,
      required: [true, 'Supplier email is required'],
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address']
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
      minlength: [5, 'Phone number must be at least 5 characters'],
      maxlength: [30, 'Phone number cannot exceed 30 characters']
    },
    address: {
      type: String,
      required: [true, 'Address is required'],
      trim: true,
      minlength: [5, 'Address must be at least 5 characters'],
      maxlength: [300, 'Address cannot exceed 300 characters']
    },
    categories: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Category'
      }
    ],
    gstNumber: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: [30, 'GST number cannot exceed 30 characters'],
      default: ''
    },
    isActive: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true
  }
);

supplierSchema.index({ isActive: 1, name: 1 });
supplierSchema.index({ categories: 1 });

module.exports = mongoose.model('Supplier', supplierSchema);
