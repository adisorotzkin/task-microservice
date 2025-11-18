# Tasks Microservice

A self-contained microservice that exposes an HTTP API for asynchronous task processing with real-time metrics and worker pool management.

## 📋 Overview

This microservice allows clients to:
- Enqueue tasks for asynchronous processing
- Retrieve real-time processing metrics
- Automatically manage worker lifecycle based on load
- Handle task failures with automatic retries
- Log all task processing to a shared file with safe concurrent writes

## 🏗️ Architecture

### Components

- **HTTP API Server** (Express.js) - REST endpoints for task submission and statistics
- **Task Queue** - FIFO queue for pending tasks
- **Worker Pool** - Dynamic worker management with automatic scaling
- **Statistics Module** - Real-time metrics tracking
- **Shared Log File** - Thread-safe logging with mutex synchronization

### Key Features

- ✅ **Dynamic Worker Scaling**: Workers are created on-demand up to CPU core count
- ✅ **Automatic Cleanup**: Idle workers are terminated after timeout period
- ✅ **Retry Mechanism**: Failed tasks are automatically retried with configurable delay
- ✅ **Thread-Safe Logging**: Concurrent file writes are synchronized using mutex
- ✅ **Real-time Metrics**: Track processing statistics, queue length, and worker status

## 🚀 Quick Start

### Prerequisites

- Node.js v14.x or higher (v18+ recommended)
- npm v6.x or higher

### Installation

```bash
# Clone or download the project
cd tasks-microservice

# Install dependencies
npm install
```

### Configuration

Create a `.env` file in the root directory (or use the provided one):

```env
SERVER_PORT=3000
TASK_SIMULATED_DURATION=2000
TASK_SIMULATED_ERROR_PERCENTAGE=0.3
TASK_ERROR_RETRY_DELAY=500
TASK_MAX_RETRIES=3
WORKER_TIMEOUT=10000
```

### Running the Service

```bash
# Production mode
npm start
```

The service will start on `http://localhost:3000` (or the port specified in `.env`).

## 📡 API Endpoints

### POST /tasks

Create a new task and add it to the processing queue.

**Request:**
```bash
curl -X POST http://localhost:3000/tasks \
  -H "Content-Type: application/json" \
  -d '{"message": "Your task message here"}'
```

**Request Body:**
```json
{
  "message": "string (required)"
}
```

**Response (201 Created):**
```json
{
  "taskId": "task-1-1700000000000"
}
```

**Error Responses:**
- `400 Bad Request` - Missing or invalid message field
- `500 Internal Server Error` - Server error

---

### GET /statistics

Get current processing metrics.

**Request:**
```bash
curl http://localhost:3000/statistics
```

**Response (200 OK):**
```json
{
  "tasksProcessed": 100,
  "taskRetries": 15,
  "tasksSucceeded": 85,
  "tasksFailed": 15,
  "averageProcessingTime": 2050,
  "queueLength": 5,
  "idleWorkers": 2,
  "activeWorkers": 3
}
```

**Metrics Explanation:**
- `tasksProcessed` - Total number of tasks that completed (succeeded or failed)
- `taskRetries` - Number of retry attempts made
- `tasksSucceeded` - Number of tasks that completed successfully
- `tasksFailed` - Number of tasks that failed after max retries
- `averageProcessingTime` - Average time (ms) per task attempt
- `queueLength` - Current number of tasks waiting in queue
- `idleWorkers` - Number of workers waiting for tasks
- `activeWorkers` - Number of workers currently processing tasks

---

### GET /health

Health check endpoint (bonus).

**Request:**
```bash
curl http://localhost:3000/health
```

**Response (200 OK):**
```json
{
  "status": "healthy",
  "uptime": 123.456,
  "workerPool": {
    "totalWorkers": 4,
    "activeWorkers": 2,
    "idleWorkers": 2,
    "maxWorkers": 8,
    "isRunning": true
  }
}
```

## ⚙️ Environment Variables

| Variable | Description | Default | Example |
|----------|-------------|---------|---------|
| `SERVER_PORT` | HTTP server port | `3000` | `8080` |
| `TASK_SIMULATED_DURATION` | Simulated task processing time (ms) | `2000` | `5000` |
| `TASK_SIMULATED_ERROR_PERCENTAGE` | Probability of task failure (0-1) | `0.3` | `0.5` |
| `TASK_ERROR_RETRY_DELAY` | Delay between retry attempts (ms) | `500` | `1000` |
| `TASK_MAX_RETRIES` | Maximum retry attempts per task | `3` | `5` |
| `WORKER_TIMEOUT` | Idle time before worker cleanup (ms) | `10000` | `30000` |

## 🔄 How It Works

### Task Lifecycle

1. **Client submits task** via `POST /tasks`
2. **Task is enqueued** with unique ID and metadata
3. **Worker Pool monitors queue** every 100ms
4. **Worker is created** (if needed and under max limit)
5. **Worker dequeues task** and begins processing:
   - Acquires file lock
   - Writes log entry with timestamp, worker ID, task ID, and message
   - Releases file lock
   - Simulates processing (sleep)
   - Simulates random failure based on error rate
6. **On success**: Task marked as complete, statistics updated
7. **On failure**: Task re-queued with incremented attempt counter
8. **After retry delay**: Task attempted again by available worker
9. **Max retries reached**: Task marked as permanently failed
10. **Worker idle timeout**: Worker terminates after 10s of inactivity

### Worker Pool Behavior

- **Maximum workers** = Number of CPU cores (e.g., 8 cores = max 8 workers)
- **Workers are created** only when:
  - Tasks are waiting in queue AND
  - No idle workers are available AND
  - Current worker count < max workers
- **Workers are terminated** when:
  - No tasks in queue AND
  - Worker has been idle for `WORKER_TIMEOUT` milliseconds

### Concurrency & Thread Safety

The shared log file (`tasks.log`) is accessed by multiple workers concurrently. To prevent race conditions and corrupted writes, the system uses a **mutex lock** from the `async-mutex` library:

```javascript
// Only one worker can write at a time
const release = await fileLock.acquire();
try {
  await fs.appendFile('tasks.log', logEntry);
} finally {
  release(); // Always release the lock
}
```

## 📁 Project Structure

```
tasks-microservice/
├── src/
    ├── middleware/
        ├── validationTask.js  
│   ├── server.js          # HTTP API server and endpoints
│   ├── taskQueue.js       # Task queue management (FIFO)
│   ├── workerPool.js      # Worker lifecycle and task processing
│   └── statistics.js      # Metrics tracking
├── .env                  # Environment configuration
├── .gitignore            # Git ignore rules
├── package.json          # Dependencies and scripts
├── tasks.log             # Task processing log (generated)
└── README.md             # This file
```

## 🧪 Testing

### Manual Testing with curl

```bash
# Start the server
npm start

# In another terminal, send tasks
curl -X POST http://localhost:3000/tasks \
  -H "Content-Type: application/json" \
  -d '{"message":"Test task 1"}'

curl -X POST http://localhost:3000/tasks \
  -H "Content-Type: application/json" \
  -d '{"message":"Test task 2"}'

# Check statistics
curl http://localhost:3000/statistics

# Check health
curl http://localhost:3000/health
```

## 📦 Dependencies

- **express** (^4.18.2) - HTTP server framework
- **dotenv** (^16.3.1) - Environment variable management
- **async-mutex** (^0.4.0) - Mutex lock for concurrent file access
- **uuid** (^8.3.2) - Generate id automaticlly
- **denque** (^2.1.0) - Queue for high performance


## 🔒 Security Considerations

- No authentication implemented (add as needed for production)
- Input validation is basic (enhance for production use)
- No rate limiting (consider adding for production)
- Logs may contain sensitive data (sanitize as needed)

## 📝 License

ISC

## 👤 Author

Adi Sorotzkin
Created as a home assignment for ZEST security.

---

**Happy Task Processing! 🚀**
