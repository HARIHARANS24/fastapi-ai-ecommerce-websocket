# AURELIA | Avant-Garde Cyber-Luxury

AURELIA is a premium full-stack e-commerce platform dedicated to immersive haute couture and cyber-luxury fashion. The application features a stunning, minimalist design with a FastAPI-powered backend and a responsive vanilla frontend.

## 🚀 Live Demo
The application is deployed on Google Cloud Run:
[https://aurelia-r6m4qkvhta-uc.a.run.app](https://aurelia-r6m4qkvhta-uc.a.run.app)

## ✨ Key Features
- **Luxury Catalog**: A curated selection of high-end fashion items with detailed descriptions and immersive imagery.
- **AI Concierge**: An intelligent WebSocket-based chat assistant that provides sizing advice, material information, and styling recommendations.
- **JWT Authentication**: Secure user registration and login system.
- **Responsive Design**: A premium, "Obsidian & Gold" themed interface that works seamlessly across desktop and mobile.
- **Interactive Cart**: A fluid checkout experience with real-time stock validation.

## 🛠️ Technology Stack
- **Backend**: [FastAPI](https://fastapi.tiangolo.com/) (Python)
- **Frontend**: Vanilla HTML5, CSS3 (Custom Design System), and JavaScript
- **Communication**: WebSockets for the AI Concierge
- **Security**: PyJWT for authentication
- **Deployment**: Google Cloud Run & Artifact Registry

## 📂 Project Structure
```text
├── backend/                 # FastAPI backend (API + WebSocket logic)
│   ├── __pycache__/         # Python cache files
│   ├── main.py              # Core API endpoints & server logic
│   └── requirements.txt     # Python dependencies
│
├── frontend/                # Static frontend (UI layer)
│   ├── assets/              # Product & branding images
│   │   ├── aurelia-signature-tote.png
│   │   ├── cashmere-winter-coat.png
│   │   ├── champagne-velvet-blazer.png
│   │   ├── ivory-crepe-midi-dress.png
│   │   ├── obsidian-merino-turtleneck.png
│   │   ├── obsidian-silk-gown.png
│   │   ├── platinum-silk-tie.png
│   │   ├── sable-leather-card-holder.png
│   │   ├── sapphire-pendant.png
│   │   ├── the-obsidian-standard.png
│   │   └── uncompromising-craftsmanship.png
│   │
│   ├── about.html           # About page
│   ├── checkout.html        # Checkout flow
│   ├── contact.html         # Contact page
│   ├── dashboard.html       # User/admin dashboard
│   ├── index.html           # Landing page
│   ├── navbar.js            # Navigation component
│   ├── script.js            # Frontend logic
│   └── style.css            # Styling system
│
├── venv/                    # Python virtual environment (ignore in Git)
│   ├── Include/
│   ├── Lib/
│   └── Scripts/
│
├── Dockerfile              # Container setup
├── .dockerignore           # Docker ignore rules
├── .gcloudignore           # Google Cloud ignore rules
├── .gitignore              # Git ignore rules
├── README.md               # Project documentation
└── pyvenv.cfg              # Virtual environment config
```

## 💻 Local Development

### Prerequisites
- Python 3.11+
- Docker (optional, for containerization)

### Setup
1. **Clone the repository**:
   ```bash
   git clone <repository-url>
   cd "AI PROJECT BUILDING"
   ```

2. **Set up a virtual environment**:
   ```bash
   python -m venv venv
   source venv/bin/activate  # On Windows: .\venv\Scripts\activate
   ```

3. **Install dependencies**:
   ```bash
   pip install -r backend/requirements.txt
   ```

4. **Run the application**:
   ```bash
   python -m uvicorn backend.main:app --reload
   ```
   Access the app at `http://localhost:8000`.

## ☁️ Deployment
The project is configured for seamless deployment to **Google Cloud Run**.

```bash
gcloud run deploy aurelia --source . --region us-central1
```

Note: Ensure `.gcloudignore` is present to exclude `venv/` and other local development files for faster uploads.
