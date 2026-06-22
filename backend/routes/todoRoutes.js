const express = require('express');
const router = express.Router();
const todoController = require('../controllers/todoController');
const userController = require('../controllers/userController');
const { authMiddleware } = require('../middleware/auth');

// Authentication (no middleware)
router.post('/signup', todoController.signUp);
router.post('/login', todoController.login);

// User Management (auth required)
router.put('/users/:id', authMiddleware, userController.updateUser);
router.delete('/users/:id', authMiddleware, userController.deleteUser);

// Todos Management (auth required)
router.get('/todos', authMiddleware, todoController.getAllTodos);
router.post('/todos', authMiddleware, todoController.createTodo);
router.put('/todos/:id', authMiddleware, todoController.updateTodo);
router.delete('/todos/:id', authMiddleware, todoController.deleteTodo);

// Workspaces Management (auth required)
router.get('/workspaces', authMiddleware, todoController.getAllWorkspaces);
router.post('/workspaces', authMiddleware, todoController.createWorkspace);
router.put('/workspaces/:id', authMiddleware, todoController.updateWorkspace);
router.delete('/workspaces/:id', authMiddleware, todoController.deleteWorkspace);

module.exports = router;
