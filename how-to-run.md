# How to Run BrainBox

This guide provides detailed, step-by-step instructions on how to run the BrainBox project. You can choose to run both the frontend and backend locally for development, or use Docker to run the backend in a containerized environment.

---

## 1. Prerequisites

Ensure you have the following installed on your system:
- **Node.js** (v20 or higher)
- **npm** (v10 or higher)
- **Docker & Docker Compose** (Optional, only if you plan to containerize the backend)

You also need accounts and API keys for the following services:
- **Supabase**: For PostgreSQL database, vector storage, and authentication.
- **OpenAI / Anthropic / Groq**: Depending on the specific AI model you have configured for embeddings and inference.

---

## 2. Environment Setup

Before starting the applications, you must configure your environment variables.

1. **Root `.env` File**:
   Copy the example environment file in the root directory:
   ```bash
   cp .env.example .env
   ```

2. **Configure the Keys**:
   Open the newly created `.env` file and fill in the required values. Your file should look like this:
   ```env
   PORT=4000
   NODE_ENV=development
   DATABASE_URL=postgresql://postgres:[PASSWORD]@db.[PROJECT].supabase.co:5432/postgres
   SUPABASE_URL=https://[PROJECT].supabase.co
   SUPABASE_SERVICE_KEY=your_service_role_key
   GROQ_API_KEY=gsk_your_groq_key
   UPLOAD_DIR=./uploads
   MAX_FILE_SIZE_MB=50
   FRONTEND_URL=http://localhost:3000
   NEXT_PUBLIC_SUPABASE_URL=https://[PROJECT].supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_public_key
   NEXT_PUBLIC_API_URL=http://localhost:4000
   ```

   *Note: If you have separate `.env` files in the `frontend/` (like `.env.local`) or `backend/` directories, ensure they are also populated with their respective keys as outlined above.*

---

## 3. Running Locally (Development Mode)

This is the recommended approach for active development.

### Step 3.1: Start the Backend
Open a new terminal session and navigate to the `backend` directory:
```bash
cd backend
npm install
npm run dev
```
The backend server will start and listen on `http://localhost:4000`.

### Step 3.2: Start the Frontend
Open a **second** terminal session and navigate to the `frontend` directory:
```bash
cd frontend
npm install
npm run dev
```
The frontend application will start and be accessible at `http://localhost:3000`.

---

## 4. Running with Docker (Production/Hybrid Mode)

We provide a `docker-compose.yml` file to quickly spin up the backend service in an isolated container.

### Step 4.1: Build and Run the Backend Container
In the root directory of the project, run the following command:
```bash
docker-compose up --build -d
```
- The `--build` flag ensures the Docker image is built from the latest source code.
- The `-d` flag runs the container in detached mode (in the background).
- The backend will be mapped to your host's port `4000`, and a persistent volume (`BrainBox_uploads`) will be created for uploaded files.

### Step 4.2: Check Backend Logs (Optional)
To monitor the backend container's output, you can run:
```bash
docker-compose logs -f backend
```

### Step 4.3: Start the Frontend Locally
Currently, the `docker-compose.yml` is configured for the backend. You still need to run the frontend locally to interact with it:
```bash
cd frontend
npm install
npm run build
npm run start
```
*(You can also just use `npm run dev` for the frontend if you still want hot-reloading while the backend is Dockerized).*

### Step 4.4: Stopping Docker Containers
When you are finished, you can gracefully stop the backend container by running the following in the root directory:
```bash
docker-compose down
```

---

## 5. First-Time Database Setup

If this is your first time running the project, you must apply the database schema.
1. Log in to your [Supabase Dashboard](https://supabase.com).
2. Go to the **SQL Editor**.
3. Copy the schema provided in Phase 2 of the `setup-guide.md`.
4. Run the SQL script to create the necessary tables (`items`), enable the `vector` extension, and configure Row Level Security (RLS).

---

## 6. Verification
- **Backend Health Check**: You can verify the backend is running by navigating to `http://localhost:4000/health` (if the route is configured) or by monitoring the terminal/Docker logs.
- **Frontend App**: Open `http://localhost:3000` in your web browser. You should see the BrainBox login or dashboard screen.
