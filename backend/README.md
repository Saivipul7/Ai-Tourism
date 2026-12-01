# TripWise AI — Backend API

Smart personalized tourism platform backend built with Django 5, Django REST Framework, SimpleJWT, SQLite, drf-spectacular, and Google Gemini AI (with a deterministic offline fallback).

> **Note:** All trip costs are approximate estimates (not live prices), and seeded destinations are marked as demo data (`is_demo_data=True`).

---

## Project Structure

```text
backend/
├── manage.py
├── requirements.txt
├── pytest.ini
├── .env.example
├── .gitignore
├── api_examples.http
├── config/
│   ├── exceptions.py          # Consistent JSON error handler
│   ├── settings.py
│   ├── urls.py
│   ├── wsgi.py
│   └── asgi.py
└── apps/
    ├── accounts/              # JWT auth: register, login, refresh, me, create_demo_user
    ├── destinations/          # Public destination discovery + seed_destinations
    ├── trips/                 # Trip model, CRUD, and services layer
    │   └── services/
    │       ├── ai_planner.py        # Gemini API integration + retry + fallback
    │       ├── fallback_planner.py  # Deterministic template-based planner
    │       ├── validators.py        # Strict JSON schema validator
    │       └── budget.py            # Server-side cost reconciliation & warnings
    └── chat/                  # Travel assistant endpoint + optional history
        └── services.py        # Gemini chat + itinerary revision + fallback
```

---

## Setup & Run Locally (Windows PowerShell)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

# Optional: configure environment variables
copy .env.example .env

# Database setup & demo data
python manage.py makemigrations
python manage.py migrate
python manage.py seed_destinations
python manage.py create_demo_user

# Run tests
pytest -v

# Start development server
python manage.py runserver
```

API Base URL: `http://127.0.0.1:8000/api/`  
Interactive OpenAPI Docs (Swagger UI): `http://127.0.0.1:8000/api/docs/`

---

## Environment Variables (`.env`)

| Variable | Description | Default |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | Google Gemini API key. Leave empty to use fallback planner. | `""` |
| `GEMINI_MODEL` | Gemini model name. | `gemini-2.5-flash` |
| `DJANGO_SECRET_KEY` | Django cryptographic secret key. | dev fallback key |
| `DEBUG` | Enable debug mode (`True` / `False`). | `True` |
| `ALLOWED_HOSTS` | Comma-separated hostnames. | `localhost,127.0.0.1` |
| `CORS_ALLOWED_ORIGINS` | Comma-separated allowed frontend origins. | `http://localhost:5173,http://127.0.0.1:5173` |

### Switching Between Gemini AI and Fallback Mode

- **AI Mode:** Set `GEMINI_API_KEY=your_api_key_here` in `backend/.env` and restart `runserver`. Responses will return `"generated_by": "ai"`. If Gemini times out, errors, or returns malformed JSON after one retry, the backend automatically falls back and returns `"generated_by": "fallback"`.
- **Fallback Mode:** Leave `GEMINI_API_KEY` empty. The deterministic planner uses curated `Destination` data and user interests to produce the exact same validated JSON schema (`"generated_by": "fallback"`).

---

## API Endpoints

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health/` | Public | Health check (`{"status": "ok"}`) |
| `GET` | `/api/docs/` | Public | Swagger OpenAPI documentation |
| `GET` | `/api/schema/` | Public | OpenAPI YAML/JSON schema |
| `POST` | `/api/auth/register/` | Public | Register user & return JWT tokens |
| `POST` | `/api/auth/login/` | Public | Login with username or email |
| `POST` | `/api/auth/refresh/` | Public | Refresh access token |
| `GET` | `/api/auth/me/` | Bearer | Get current user profile |
| `GET` | `/api/destinations/` | Public | List destinations (`?category=`, `?max_budget=`, `?search=`) |
| `GET` | `/api/destinations/<id>/` | Public | Retrieve single destination |
| `POST` | `/api/trips/generate/` | Public (10/min) | Generate itinerary without saving (`ai` or `fallback`) |
| `GET` | `/api/trips/` | Bearer | List current user's saved trips |
| `POST` | `/api/trips/` | Bearer | Save a generated trip |
| `GET` | `/api/trips/<id>/` | Bearer (Owner) | Get trip details (404 for non-owners) |
| `DELETE` | `/api/trips/<id>/` | Bearer (Owner) | Delete a saved trip |
| `POST` | `/api/chat/` | Public (10/min) | Travel assistant & optional itinerary revision |

### Example Request & Response: `POST /api/trips/generate/`

**Request:**
```json
{
  "destination": 1,
  "duration": 2,
  "budget": 15000,
  "travelers": 2,
  "interests": ["beaches", "food"],
  "travel_style": "standard",
  "accommodation_preference": "hotel"
}
```

**Response (`200 OK`):**
```json
{
  "destination": "Goa",
  "summary": "A 2-day standard itinerary for 2 traveler(s) to Goa...",
  "days": [
    {
      "day": 1,
      "title": "Day 1: Arrival & First Impressions",
      "activities": [
        {
          "time_slot": "morning",
          "name": "Coastal Lagoon & Water Sports (Goa)",
          "description": "Try beginner-friendly kayaking...",
          "category": "beaches",
          "estimated_cost": 1900.0
        }
      ],
      "food_suggestions": ["Regional breakfast specialty in Goa"]
    }
  ],
  "budget_breakdown": {
    "transportation": 2816.0,
    "accommodation": 9600.0,
    "food": 2816.0,
    "activities": 6200.0,
    "miscellaneous": 1280.0
  },
  "estimated_total": 22712.0,
  "budget_comparison": {
    "user_budget": 15000.0,
    "difference": -7712.0,
    "within_budget": false,
    "warning": "Approximate estimated cost (INR 22,712) exceeds your budget (INR 15,000) by INR 7,712. All costs are estimates.",
    "cheaper_alternatives": [
      "Switch accommodation to hostels, homestays, or budget guesthouses outside the city center."
    ]
  },
  "travel_tips": ["Recommended season for Goa: November to February."],
  "disclaimer": "All costs are approximate estimates, not live prices.",
  "generated_by": "fallback"
}
```

---

## Connecting the React Frontend

- **Base URL:** `http://127.0.0.1:8000/api` (or `VITE_API_BASE_URL` in React `.env`)
- **CORS:** `CORS_ALLOWED_ORIGINS` already allows `http://localhost:5173` and `http://127.0.0.1:5173`.
- **Auth Header:** `Authorization: Bearer <access_token>`

### Axios Client with Token Refresh Interceptor

```javascript
import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api",
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
  const access = localStorage.getItem("access_token");
  if (access) {
    config.headers.Authorization = `Bearer ${access}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      const refresh = localStorage.getItem("refresh_token");
      if (refresh) {
        try {
          const { data } = await axios.post(
            `${api.defaults.baseURL}/auth/refresh/`,
            { refresh }
          );
          localStorage.setItem("access_token", data.access);
          originalRequest.headers.Authorization = `Bearer ${data.access}`;
          return api(originalRequest);
        } catch {
          localStorage.removeItem("access_token");
          localStorage.removeItem("refresh_token");
        }
      }
    }
    return Promise.reject(error);
  }
);

export default api;
```
