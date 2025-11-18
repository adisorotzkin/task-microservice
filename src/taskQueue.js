/**
 * Task Queue Module
 * Manages the queue of tasks waiting to be processed
 */

const { v4: uuidv4 } = require('uuid');
const Denque = require('denque');
const statistics = require('./statistics');

class TaskQueue {
  constructor() {
    this.queue = new Denque();
  }

  /**
   * Add a new task to the queue
   * @param {string} message - The task message
   * @returns {Object} The created task with its ID
   */
  enqueue(message) {
    const task = {
      id: uuidv4(),
      message: message,
      createdAt: new Date().toISOString(),
      attempts: 0,
      maxRetries: parseInt(process.env.TASK_MAX_RETRIES) || 3
    };

    this.queue.push(task);
    
    statistics.updateQueueLength(this.queue.length);
    
    console.log(`[Queue] Task ${task.id} added. Queue length: ${this.queue.length}`);
    
    return task;
  }

  /**
   * Remove and return the next task from the queue
   * @returns {Object|null} The next task or null if queue is empty
   */
  dequeue() {
    const task = this.queue.shift();
    
    statistics.updateQueueLength(this.queue.length);
    
    if (task) {
      console.log(`[Queue] Task ${task.id} dequeued. Queue length: ${this.queue.length}`);
    }
    
    return task || null;
  }

  /**
   * Re-add a failed task to the queue for retry
   * @param {Object} task - The task to retry
   * @returns {boolean} True if task was re-queued, false if max retries reached
   */
  requeue(task) {
    if (task.attempts >= task.maxRetries) {
      console.log(`[Queue] Task ${task.id} exceeded max retries (${task.maxRetries})`);
      return false;
    }

    task.attempts++;
    
    this.queue.push(task);
    
    statistics.updateQueueLength(this.queue.length);
    
    console.log(`[Queue] Task ${task.id} re-queued for retry (attempt ${task.attempts}/${task.maxRetries})`);
    
    return true;
  }

  /**
   * Look at the next task without removing it
   * @returns {Object|null} The next task or null if queue is empty
   */
  peek() {
    return this.queue.peekFront() || null;
  }

  /**
   * Check if the queue is empty
   * @returns {boolean} True if empty, false otherwise
   */
  isEmpty() {
    return this.queue.isEmpty();
  }

  /**
   * Get the current queue length
   * @returns {number} Number of tasks in queue
   */
  getLength() {
    return this.queue.length;
  }

  /**
   * Get all tasks in the queue (for debugging)
   * @returns {Array} Array of tasks
   */
  getAllTasks() {
    return this.queue.toArray();  
  }

  /**
   * Clear the entire queue (useful for testing)
   */
  clear() {
    this.queue.clear();
    statistics.updateQueueLength(0);
    console.log('[Queue] Queue cleared');
  }
}

module.exports = new TaskQueue();
