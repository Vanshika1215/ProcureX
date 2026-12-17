const Department = require('../models/Department');
const Category = require('../models/Category');
const AppError = require('../utils/AppError');
const { RESOURCE_TYPES } = require('../utils/constants');
const { logActivity } = require('./activityService');

async function listDepartments({ activeOnly = false } = {}) {
  const filter = activeOnly ? { isActive: true } : {};
  return Department.find(filter).sort({ name: 1 }).lean();
}

async function createDepartment(actorId, { name, code, description }) {
  const dept = await Department.create({
    name: String(name).trim(),
    code: String(code).trim().toUpperCase(),
    description: description ? String(description).trim() : ''
  });

  await logActivity({
    userId: actorId,
    action: 'DEPARTMENT_CREATED',
    resourceType: RESOURCE_TYPES.DEPARTMENT,
    resourceId: dept._id,
    description: `Created department ${dept.name} (${dept.code})`
  });

  return dept;
}

async function updateDepartment(actorId, id, { name, code, description, isActive }) {
  const update = {
    name: String(name).trim(),
    code: String(code).trim().toUpperCase(),
    description: description !== undefined ? String(description).trim() : ''
  };
  if (typeof isActive === 'boolean') {
    update.isActive = isActive;
  }

  const dept = await Department.findByIdAndUpdate(id, { $set: update }, { new: true, runValidators: true });
  if (!dept) {
    throw new AppError('Department not found', 404, 'DEPARTMENT_NOT_FOUND');
  }

  await logActivity({
    userId: actorId,
    action: 'DEPARTMENT_UPDATED',
    resourceType: RESOURCE_TYPES.DEPARTMENT,
    resourceId: dept._id,
    description: `Updated department ${dept.name} (${dept.code})`
  });

  return dept;
}

async function listCategories({ activeOnly = false } = {}) {
  const filter = activeOnly ? { isActive: true } : {};
  return Category.find(filter).sort({ name: 1 }).lean();
}

async function createCategory(actorId, { name, description }) {
  const category = await Category.create({
    name: String(name).trim(),
    description: description ? String(description).trim() : ''
  });

  await logActivity({
    userId: actorId,
    action: 'CATEGORY_CREATED',
    resourceType: RESOURCE_TYPES.CATEGORY,
    resourceId: category._id,
    description: `Created category ${category.name}`
  });

  return category;
}

async function updateCategory(actorId, id, { name, description, isActive }) {
  const update = {
    name: String(name).trim(),
    description: description !== undefined ? String(description).trim() : ''
  };
  if (typeof isActive === 'boolean') {
    update.isActive = isActive;
  }

  const category = await Category.findByIdAndUpdate(id, { $set: update }, { new: true, runValidators: true });
  if (!category) {
    throw new AppError('Category not found', 404, 'CATEGORY_NOT_FOUND');
  }

  await logActivity({
    userId: actorId,
    action: 'CATEGORY_UPDATED',
    resourceType: RESOURCE_TYPES.CATEGORY,
    resourceId: category._id,
    description: `Updated category ${category.name}`
  });

  return category;
}

module.exports = {
  listDepartments,
  createDepartment,
  updateDepartment,
  listCategories,
  createCategory,
  updateCategory
};
