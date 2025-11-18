/**
 * HTTP Server
 * Exposes REST API endpoints for task management
 */

require('dotenv').config();
const express = require('express');
const taskQueue = require('./taskQueue');
const workerPool = require('./workerPool');
const statistics = require('./statistics');
const validateTask = require('./middleware/validateTask');

const app = express();
const PORT = process.env.SERVER_PORT || 3000;

app.use(express.json());

app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

/**
 * POST /tasks
 * Create a new task and add it to the processing queue
 * 
 * Request body: { "message": "your message here" }
 * Response: { "taskId": "task-1-1234567890" }
 */
app.post('/tasks', validateTask, (req, res) => {
  try {
    const { message } = req.body;
    const task = taskQueue.enqueue(message);

    console.log(`[API] Task ${task.id} created`);

    res.status(201).json({ taskId: task.id });

  } catch (error) {
    console.error('[API] Error creating task:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /statistics
 * Get current processing statistics
 * 
 * Response: {
 *   "tasksProcessed": 100,
 *   "taskRetries": 15,
 *   "tasksSucceeded": 85,
 *   "tasksFailed": 15,
 *   "averageProcessingTime": 2050,
 *   "queueLength": 5,
 *   "idleWorkers": 2,
 *   "activeWorkers": 3
 * }
 */
app.get('/statistics', (req, res) => {
  try {
    const stats = statistics.getStats();
    
    console.log(`[API] Statistics requested`);
    
    res.status(200).json(stats);
    
  } catch (error) {
    console.error('[API] Error getting statistics:', error);
    res.status(500).json({ 
      error: 'Internal server error' 
    });
  }
});

/**
 * GET /health
 * Health check endpoint (bonus - not required but useful)
 */
app.get('/health', (req, res) => {
  const poolStatus = workerPool.getStatus();
  
  res.status(200).json({
    status: 'healthy',
    uptime: process.uptime(),
    workerPool: poolStatus
  });
});

/**
 * 404 handler for undefined routes
 */
app.use((req, res) => {
  res.status(404).json({ 
    error: 'Endpoint not found',
    availableEndpoints: [
      'POST /tasks',
      'GET /statistics',
      'GET /health'
    ]
  });
});

/**
 * Global error handler
 */
app.use((err, req, res, next) => {
  console.error('[API] Unhandled error:', err);
  res.status(500).json({ 
    error: 'Internal server error' 
  });
});

/**
 * Start the server
 */
function startServer() {
  console.log('[Server] Starting worker pool...');
  workerPool.start();
  
  app.listen(PORT, () => {
    console.log('='.repeat(60));
    console.log(`🚀 Tasks Microservice is running!`);
    console.log('='.repeat(60));
    console.log(`📡 Server listening on port ${PORT}`);
    console.log(`🔧 Max workers: ${workerPool.maxWorkers}`);
    console.log(`⏱️ Task duration: ${process.env.TASK_SIMULATED_DURATION}ms`);
    console.log(`❌ Error rate: ${(process.env.TASK_SIMULATED_ERROR_PERCENTAGE * 100).toFixed(0)}%`);
    console.log(`🔄 Max retries: ${process.env.TASK_MAX_RETRIES}`);
    console.log('='.repeat(60));
    console.log('\n📝 Available endpoints:');
    console.log(`  POST   http://localhost:${PORT}/tasks`);
    console.log(`  GET    http://localhost:${PORT}/statistics`);
    console.log(`  GET    http://localhost:${PORT}/health`);
    console.log('\n✨ Ready to accept requests!\n');
  });
}

/**
 * Graceful shutdown handler
 */
function shutdown() {
  console.log('\n[Server] Shutting down gracefully...');
  
  workerPool.stop();
  
  setTimeout(() => {
    console.log('[Server] Goodbye! 👋\n');
    process.exit(0);
  }, 1000);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

startServer();

module.exports = app; 

// TODO: In production, replace console.log with a structured logger (like pino or winston)
