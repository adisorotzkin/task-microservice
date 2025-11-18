/**
 * Worker Pool Module
 * Manages dynamic worker creation, task processing, and worker lifecycle
 */

const os = require('os');
const fs = require('fs').promises;
const { Mutex } = require('async-mutex');
const taskQueue = require('./taskQueue');
const statistics = require('./statistics');

const fileLock = new Mutex();

class WorkerPool {
  constructor() {
    this.maxWorkers = os.cpus().length; 
    this.workerTimeout = parseInt(process.env.WORKER_TIMEOUT) || 10000;
    this.taskDuration = parseInt(process.env.TASK_SIMULATED_DURATION) || 2000;
    this.errorRate = parseFloat(process.env.TASK_SIMULATED_ERROR_PERCENTAGE) || 0.3;
    this.retryDelay = parseInt(process.env.TASK_ERROR_RETRY_DELAY) || 500;
    this.logFile = 'tasks.log';
    this.workers = new Map(); 
    this.nextWorkerId = 1;
    this.isRunning = false;
    this.checkInterval = null;
    
    console.log(`[WorkerPool] Initialized with max ${this.maxWorkers} workers`);
  }

  /**
   * Start the worker pool
   * This begins monitoring the queue and creating workers as needed
   */
  start() {
    if (this.isRunning) {
      console.log('[WorkerPool] Already running');
      return;
    }
    
    this.isRunning = true;
    console.log('[WorkerPool] Starting...');
    
    this.checkInterval = setInterval(() => {
      this.checkQueueAndCreateWorkers();
    }, 100);
  }

  /**
   * Stop the worker pool
   * Stops creating new workers but allows existing workers to finish
   */
  stop() {
    if (!this.isRunning) return;
    
    this.isRunning = false;
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
      this.checkInterval = null;
    }
    
    console.log('[WorkerPool] Stopped');
  }

  /**
   * Check if we need to create new workers
   * Creates workers up to maxWorkers limit if there are tasks in queue
   */
  checkQueueAndCreateWorkers() {
    if (!this.isRunning) return;
    
    if (taskQueue.isEmpty()) {
      this.updateStatistics();
      return;
    }
    
    const activeWorkers = Array.from(this.workers.values())
      .filter(w => w.isActive).length;
    const idleWorkers = this.workers.size - activeWorkers;
    if (idleWorkers > 0) {
      return;
    }
    
    if (this.workers.size >= this.maxWorkers) {
      return;
    }
    
    this.createWorker();
  }

  /**
   * Create a new worker
   * A worker processes tasks until it times out from inactivity
   */
  createWorker() {
    const workerId = this.nextWorkerId++;
    
    const worker = {
      id: workerId,
      isActive: false, 
      lastActivityTime: Date.now(),
      timeoutTimer: null
    };
    
    this.workers.set(workerId, worker);
    
    console.log(`[WorkerPool] Created Worker-${workerId} (Total: ${this.workers.size}/${this.maxWorkers})`);
    
    this.runWorker(worker);
    
    this.updateStatistics();
  }

  /**
   * Main worker processing loop
   * Worker continuously tries to get tasks from queue until timeout
   */
  async runWorker(worker) {
    console.log(`[Worker-${worker.id}] Started`);
    
    while (this.workers.has(worker.id)) {
      const task = taskQueue.dequeue();
      
      if (!task) {
        this.scheduleWorkerTimeout(worker);
        await this.sleep(100);
        continue;
      }
      
      if (worker.timeoutTimer) {
        clearTimeout(worker.timeoutTimer);
        worker.timeoutTimer = null;
      }
      worker.isActive = true;
      worker.lastActivityTime = Date.now();
      this.updateStatistics();
      console.log(`[Worker-${worker.id}] Processing Task-${task.id} (attempt ${task.attempts + 1}/${task.maxRetries + 1})`);
      await this.processTask(worker, task);
      
      worker.isActive = false;
      this.updateStatistics();
    }
    
    console.log(`[Worker-${worker.id}] Exited`);
  }

  /**
   * Process a single task
   * Writes to log, simulates work, handles errors and retries
   */
  async processTask(worker, task) {
    const startTime = Date.now();
    
    try {
      await this.writeToLog(worker.id, task.id, task.message);
      await this.sleep(this.taskDuration);
      if (Math.random() < this.errorRate) {
        throw new Error('Simulated task failure');
      }
      
      const processingTime = Date.now() - startTime;
      
      if (task.attempts > 0) {
        statistics.recordRetry(processingTime);
        statistics.recordSuccess(processingTime);
        console.log(`[Worker-${worker.id}] Task-${task.id} succeeded after ${task.attempts} retries`);
      } else {
        statistics.recordSuccess(processingTime);
        console.log(`[Worker-${worker.id}] Task-${task.id} completed successfully`);
      }
    } catch (error) {
      const processingTime = Date.now() - startTime;
      
      console.log(`[Worker-${worker.id}] Task-${task.id} failed: ${error.message}`);
      
      if (task.attempts > 0) {
        statistics.recordRetry(processingTime);
      }
      
      const requeued = taskQueue.requeue(task);
      
      if (requeued) {
        console.log(`[Worker-${worker.id}] Task-${task.id} will retry after ${this.retryDelay}ms delay`);
        await this.sleep(this.retryDelay);
      } else {
        statistics.recordFailure();
        console.log(`[Worker-${worker.id}] Task-${task.id} failed permanently after ${task.attempts} attempts`);
      }
    }
  }

  /**
   * Write a log entry to the shared log file
   * Uses mutex to ensure only one worker writes at a time
   */
  async writeToLog(workerId, taskId, message) {
    const release = await fileLock.acquire();
    
    try {
      const timestamp = new Date().toISOString();
      const logEntry = `[${timestamp}] Worker-${workerId} | Task-${taskId} | ${message}\n`;
      
      await fs.appendFile(this.logFile, logEntry);
      
      console.log(`[Worker-${workerId}] Wrote to log: ${message}`);
    } finally {
      release();
    }
  }

  /**
   * Schedule a worker to be removed after timeout period of inactivity
   */
  scheduleWorkerTimeout(worker) {
    if (worker.timeoutTimer) return;
    if (worker.isActive) return;
    
    worker.timeoutTimer = setTimeout(() => {
      if (this.workers.has(worker.id) && !worker.isActive) {
        console.log(`[Worker-${worker.id}] Timed out due to inactivity`);
        this.workers.delete(worker.id);
        this.updateStatistics();
      }
    }, this.workerTimeout);
  }

  /**
   * Update statistics with current worker counts
   */
  updateStatistics() {
    const activeWorkers = Array.from(this.workers.values())
      .filter(w => w.isActive).length;
    const idleWorkers = this.workers.size - activeWorkers;
    
    statistics.updateWorkerCounts(idleWorkers, activeWorkers);
  }

  /**
   * Sleep for specified milliseconds
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Get current pool status (for debugging)
   */
  getStatus() {
    const activeWorkers = Array.from(this.workers.values())
      .filter(w => w.isActive).length;
    
    return {
      totalWorkers: this.workers.size,
      activeWorkers,
      idleWorkers: this.workers.size - activeWorkers,
      maxWorkers: this.maxWorkers,
      isRunning: this.isRunning
    };
  }
}

module.exports = new WorkerPool();
