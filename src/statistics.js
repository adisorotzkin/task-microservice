/**
 * Statistics Module
 * Tracks all metrics for task processing
 */

class Statistics {
    constructor() {
      // Task counters
      this.tasksProcessed = 0;
      this.taskRetries = 0;
      this.tasksSucceeded = 0;
      this.tasksFailed = 0;
      
      // Processing time tracking
      this.totalProcessingTime = 0;
      this.totalAttempts = 0;
      
      // Worker tracking
      this.idleWorkers = 0;
      this.activeWorkers = 0;
      
      // Queue tracking
      this.queueLength = 0;
    }
  
    /**
     * Record a successful task completion
     * @param {number} processingTime - Time taken in milliseconds
     */
    recordSuccess(processingTime) {
      this.tasksProcessed++;
      this.tasksSucceeded++;
      this.totalProcessingTime += processingTime;
      this.totalAttempts++;
    }
  
    /**
     * Record a failed task (after all retries exhausted)
     */
    recordFailure() {
      this.tasksProcessed++;
      this.tasksFailed++;
    }
  
    /**
     * Record a retry attempt
     * @param {number} processingTime - Time taken in milliseconds
     */
    recordRetry(processingTime) {
      this.taskRetries++;
      this.totalProcessingTime += processingTime;
      this.totalAttempts++;
    }
  
    /**
     * Update worker counts
     * @param {number} idle - Number of idle workers
     * @param {number} active - Number of active workers
     */
    updateWorkerCounts(idle, active) {
      this.idleWorkers = idle;
      this.activeWorkers = active;
    }
  
    /**
     * Update queue length
     * @param {number} length - Current queue length
     */
    updateQueueLength(length) {
      this.queueLength = length;
    }
  
    /**
     * Get current statistics
     * @returns {Object} Statistics object
     */
    getStats() {
      const averageProcessingTime = this.totalAttempts > 0 
        ? Math.round(this.totalProcessingTime / this.totalAttempts)
        : 0;
  
      return {
        tasksProcessed: this.tasksProcessed,
        taskRetries: this.taskRetries,
        tasksSucceeded: this.tasksSucceeded,
        tasksFailed: this.tasksFailed,
        averageProcessingTime,
        queueLength: this.queueLength,
        idleWorkers: this.idleWorkers,
        activeWorkers: this.activeWorkers
      };
    }
  
    /**
     * Reset all statistics (useful for testing)
     */
    reset() {
      this.tasksProcessed = 0;
      this.taskRetries = 0;
      this.tasksSucceeded = 0;
      this.tasksFailed = 0;
      this.totalProcessingTime = 0;
      this.totalAttempts = 0;
      this.idleWorkers = 0;
      this.activeWorkers = 0;
      this.queueLength = 0;
    }
  }
  
  // Export singleton instance
  module.exports = new Statistics();
  