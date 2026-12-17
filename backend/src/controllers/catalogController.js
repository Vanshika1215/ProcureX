const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const catalogService = require('../services/catalogService');

const listDepartments = asyncHandler(async (req, res) => {
  const activeOnly = req.query.activeOnly === 'true';
  const departments = await catalogService.listDepartments({ activeOnly });
  return sendSuccess(res, {
    message: 'Departments retrieved successfully',
    data: { departments }
  });
});

const createDepartment = asyncHandler(async (req, res) => {
  const department = await catalogService.createDepartment(req.user._id, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Department created successfully',
    data: { department }
  });
});

const updateDepartment = asyncHandler(async (req, res) => {
  const department = await catalogService.updateDepartment(req.user._id, req.params.id, req.body);
  return sendSuccess(res, {
    message: 'Department updated successfully',
    data: { department }
  });
});

const listCategories = asyncHandler(async (req, res) => {
  const activeOnly = req.query.activeOnly === 'true';
  const categories = await catalogService.listCategories({ activeOnly });
  return sendSuccess(res, {
    message: 'Categories retrieved successfully',
    data: { categories }
  });
});

const createCategory = asyncHandler(async (req, res) => {
  const category = await catalogService.createCategory(req.user._id, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Category created successfully',
    data: { category }
  });
});

const updateCategory = asyncHandler(async (req, res) => {
  const category = await catalogService.updateCategory(req.user._id, req.params.id, req.body);
  return sendSuccess(res, {
    message: 'Category updated successfully',
    data: { category }
  });
});

module.exports = {
  listDepartments,
  createDepartment,
  updateDepartment,
  listCategories,
  createCategory,
  updateCategory
};
