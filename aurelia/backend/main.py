from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect, Depends, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, Field
import asyncio
from typing import List, Optional
import os
import jwt
from datetime import datetime, timedelta

# JWT Configuration
SECRET_KEY = "aurelia_v2_super_secret_key"
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30

app = FastAPI(title="AURELIA V2 API")

# Enable CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Redirect old cached .jpg to .png to prevent broken images
@app.middleware("http")
async def redirect_jpg_to_png(request, call_next):
    if request.url.path.startswith("/assets/") and request.url.path.endswith(".jpg"):
        return RedirectResponse(url=request.url.path.replace(".jpg", ".png"))
    return await call_next(request)

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")

# --- Pydantic V2 Models ---
class UserCreate(BaseModel):
    username: str
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str

class Product(BaseModel):
    id: int
    name: str
    price: float
    image_url: str
    description: str
    category: str
    type: str
    material: str
    stock: int

class CartItem(BaseModel):
    product_id: int
    quantity: int

class PaymentRequest(BaseModel):
    items: List[CartItem]
    total_amount: float
    address: str

class ChatMessage(BaseModel):
    message: str
    context: Optional[str] = None

# -------------------------------------------------------------------
# MOCK DATA — 3 products per category (women · men · accessories)
#             3 types per category, varied materials & stock levels
# -------------------------------------------------------------------
MOCK_PRODUCTS = [

    # ── WOMEN (3 products) ──────────────────────────────────────────
    Product(
        id=1,
        name="Obsidian Silk Gown",
        price=2500.00,
        image_url="/assets/obsidian-silk-gown.png",
        description=(
            "Hand-woven in an Italian mill founded in 1887, this floor-length gown "
            "drapes in pure Mulberry silk dyed to a deep obsidian with hand-applied "
            "gold thread detailing along the décolletage. A wearable heirloom."
        ),
        category="women",
        type="dresses",
        material="silk",
        stock=2,
    ),
    Product(
        id=2,
        name="Cashmere Winter Coat",
        price=3200.00,
        image_url="/assets/cashmere-winter-coat.png",
        description=(
            "Sourced from the high-altitude Mongolian steppes, each fibre of this "
            "double-faced cashmere is hand-combed at dawn. The silhouette is "
            "oversized yet precise — a structured cocoon with mother-of-pearl buttons "
            "and a silk charmeuse lining in champagne."
        ),
        category="women",
        type="outerwear",
        material="cashmere",
        stock=1,
    ),
    Product(
        id=3,
        name="Ivory Crepe Midi Dress",
        price=1750.00,
        image_url="/assets/ivory-crepe-midi-dress.png",
        description=(
            "Cut on the bias from Japanese double-crepe, this midi silhouette features "
            "a cowl neckline and open back tied with a single ivory grosgrain ribbon. "
            "Understated precision at its finest — the antidote to ornamentation."
        ),
        category="women",
        type="dresses",
        material="crepe",
        stock=6,
    ),

    # ── MEN (3 products) ────────────────────────────────────────────
    Product(
        id=4,
        name="Champagne Velvet Blazer",
        price=1850.00,
        image_url="/assets/champagne-velvet-blazer.png",
        description=(
            "Tailored in Naples from Genoese silk-velvet in a warm champagne — a "
            "shade that refuses categorisation between gold and ivory. Horn buttons, "
            "a half-canvas chest, and a ticket pocket finished with hand-sewn pick "
            "stitching complete this singular piece."
        ),
        category="men",
        type="outerwear",
        material="velvet",
        stock=5,
    ),
    Product(
        id=5,
        name="Platinum Silk Tie",
        price=250.00,
        image_url="/assets/platinum-silk-tie.png",
        description=(
            "Woven on antique Jacquard looms in Como, this seven-fold tie shimmers "
            "with iridescent platinum threads that shift from silver to pale gold "
            "under different light conditions. Width: 8 cm. Length: 148 cm. "
            "Presented in an AURELIA lacquered box."
        ),
        category="men",
        type="accessories",
        material="silk",
        stock=0,
    ),
    Product(
        id=6,
        name="Obsidian Merino Turtleneck",
        price=680.00,
        image_url="/assets/obsidian-merino-turtleneck.png",
        description=(
            "Knitted in Scotland from extra-fine 18.5-micron Merino, this "
            "turtleneck is as much architecture as garment. The ribbed collar "
            "stands 12 cm when worn open, collapses into a clean double-fold "
            "when turned down. Midnight obsidian; a wardrobe constant."
        ),
        category="men",
        type="knitwear",
        material="merino",
        stock=8,
    ),

    # ── ACCESSORIES (3 products) ────────────────────────────────────
    Product(
        id=7,
        name="Aurelia Signature Tote",
        price=1400.00,
        image_url="/assets/aurelia-signature-tote.png",
        description=(
            "The definitive AURELIA everyday carry. Constructed from a single "
            "piece of full-grain Florentine leather in Brushed Platinum, the "
            "tote features an open top, a zipped interior pocket, and "
            "aged brass hardware. Width: 38 cm. Height: 30 cm. Depth: 14 cm."
        ),
        category="accessories",
        type="bags",
        material="leather",
        stock=15,
    ),
    Product(
        id=8,
        name="Sapphire Pendant",
        price=4500.00,
        image_url="/assets/sapphire-pendant.png",
        description=(
            "A 4.2-carat Ceylon sapphire of unheated, natural origin — certified "
            "by GIA — bezel-set in a hand-fabricated platinum mount. The chain is "
            "a fine trace in 950 platinum, 42 cm, with a lobster clasp. Each "
            "piece arrives with its gem certificate and a signed provenance card."
        ),
        category="accessories",
        type="jewelry",
        material="platinum",
        stock=3,
    ),
    Product(
        id=9,
        name="Sable Leather Card Holder",
        price=320.00,
        image_url="/assets/sable-leather-card-holder.png",
        description=(
            "Six card slots, two bill compartments, and a slim profile under 6 mm "
            "when empty. The leather is box-calf from Haas Tannerie in Alsace — "
            "the same house that supplies the Élysée Palace. Sable black with "
            "ivory contrast stitching. Monogramming available on request."
        ),
        category="accessories",
        type="bags",
        material="leather",
        stock=22,
    ),
]

MOCK_USERS_DB = {}

# --- Authentication Endpoints ---
def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=15)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


@app.post("/api/v1/auth/register", status_code=status.HTTP_201_CREATED)
async def register(user: UserCreate):
    if user.username in MOCK_USERS_DB:
        raise HTTPException(status_code=400, detail="Username already registered")
    # In production, hash passwords using bcrypt!
    MOCK_USERS_DB[user.username] = user.password
    return {"message": "User created successfully"}


@app.post("/api/v1/auth/login", response_model=Token)
async def login(form_data: OAuth2PasswordRequestForm = Depends()):
    if (
        form_data.username not in MOCK_USERS_DB
        or MOCK_USERS_DB[form_data.username] != form_data.password
    ):
        raise HTTPException(status_code=401, detail="Incorrect username or password")

    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": form_data.username}, expires_delta=access_token_expires
    )
    return {"access_token": access_token, "token_type": "bearer"}


async def get_current_user(token: str = Depends(oauth2_scheme)):
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            raise HTTPException(
                status_code=401, detail="Invalid authentication credentials"
            )
        return username
    except jwt.PyJWTError:
        raise HTTPException(
            status_code=401, detail="Invalid authentication credentials"
        )


@app.get("/api/v1/users/me")
async def read_users_me(current_user: str = Depends(get_current_user)):
    return {"username": current_user, "dashboard": "Access Granted"}


# --- Catalog API ---
@app.get("/api/v1/products", response_model=List[Product])
async def get_products(
    category: Optional[str] = None,
    type: Optional[str] = None,
    material: Optional[str] = None,
    sort: Optional[str] = None,
):
    # Simulated async DB call
    await asyncio.sleep(0.05)

    filtered = list(MOCK_PRODUCTS)

    if category:
        filtered = [p for p in filtered if p.category == category.lower()]
    if type:
        filtered = [p for p in filtered if p.type == type.lower()]
    if material:
        filtered = [p for p in filtered if p.material == material.lower()]

    if sort == "price_asc":
        filtered.sort(key=lambda x: x.price)
    elif sort == "price_desc":
        filtered.sort(key=lambda x: x.price, reverse=True)

    return filtered


# --- Single Product API ---
@app.get("/api/v1/products/{product_id}", response_model=Product)
async def get_product(product_id: int):
    await asyncio.sleep(0.02)
    product = next((p for p in MOCK_PRODUCTS if p.id == product_id), None)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    return product


# --- Checkout API ---
@app.post("/api/v1/checkout")
async def process_checkout(payment: PaymentRequest):
    # Simulate webhook-based gateway pattern & lock
    await asyncio.sleep(1.5)

    # Stock validation
    for item in payment.items:
        product = next(
            (p for p in MOCK_PRODUCTS if p.id == item.product_id), None
        )
        if not product:
            raise HTTPException(
                status_code=404, detail=f"Product {item.product_id} not found"
            )
        if product.stock < item.quantity:
            raise HTTPException(
                status_code=400,
                detail=f"Insufficient stock for {product.name}. Only {product.stock} left.",
            )

    return {
        "status": "success",
        "order_id": "ORD-" + str(int(datetime.now().timestamp())),
        "message": "Payment verified via simulated webhook. Order dispatched.",
    }


# --- WebSocket AI Concierge ---
class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket):
        self.active_connections.remove(websocket)


manager = ConnectionManager()


@app.websocket("/ws/chat")
async def websocket_endpoint(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        await websocket.send_text(
            "Agent: Welcome to AURELIA. I am your personal intelligent concierge. "
            "How may I elevate your experience today?"
        )

        while True:
            data = await websocket.receive_text()
            msg = data.lower()

            # Simulate typing delay
            await asyncio.sleep(0.5)

            response = "Agent: "

            if "size" in msg or "sizing" in msg or "fit" in msg:
                response += (
                    "Our garments are tailored to traditional European specifications.\n\n"
                    "**Size Guide:**\n"
                    "- **IT 36** (US 0 / XS)\n"
                    "- **IT 38** (US 2 / XS–S)\n"
                    "- **IT 40** (US 4 / S)\n"
                    "- **IT 42** (US 6 / M)\n"
                    "- **IT 44** (US 8 / L)\n"
                    "- **IT 46** (US 10 / XL)\n\n"
                    "May I assist you in finding your precise measurements?"
                )
            elif "sustain" in msg or "ethical" in msg or "sourcing" in msg:
                response += (
                    "Sustainability is intrinsic to AURELIA. We source ethically "
                    "hand-gathered cashmere from the high steppes, utilise vegetable-tanned "
                    "Italian leathers from Conceria Walpier, and our silks are woven in "
                    "century-old Como mills powered by renewable energy — ensuring zero "
                    "ecological compromise at every stage."
                )
            elif "material" in msg or "fabric" in msg or "care" in msg:
                response += (
                    "Each AURELIA piece is accompanied by a care card specific to its "
                    "material.\n\n"
                    "**Quick Guide:**\n"
                    "- **Silk** — Dry clean only; store folded in acid-free tissue.\n"
                    "- **Cashmere** — Hand wash cold with wool detergent; dry flat.\n"
                    "- **Velvet** — Professional steam only; never iron directly.\n"
                    "- **Leather** — Condition with our Brushed Platinum Serum quarterly.\n"
                    "- **Merino** — Machine wash on wool cycle, 30 °C.\n\n"
                    "Would you like care advice for a specific piece?"
                )
            elif "bag" in msg or "leather" in msg or "tote" in msg or "wallet" in msg:
                response += (
                    "Our leather atelier works exclusively with Florentine and Alsatian "
                    "tanneries, chosen for their century-long mastery of full-grain hides.\n\n"
                    "I particularly recommend our Aurelia Signature Tote for everyday "
                    "carry, and the Sable Leather Card Holder for the discerning minimalist.\n\n"
                    "[RECOMMENDATION: Aurelia Signature Tote]\n"
                    "[RECOMMENDATION: Sable Leather Card Holder]"
                )
            elif "jewel" in msg or "pendant" in msg or "sapphire" in msg or "platinum" in msg:
                response += (
                    "Our jewellery collection is curated with a single criterion: "
                    "provenance. Every stone is sourced unheated and natural, certified "
                    "by GIA, and set by hand in 950-grade platinum.\n\n"
                    "The Sapphire Pendant — a 4.2-carat Ceylon sapphire — is our most "
                    "coveted piece this season.\n\n"
                    "[RECOMMENDATION: Sapphire Pendant]"
                )
            elif "men" in msg or "blazer" in msg or "tie" in msg or "turtleneck" in msg:
                response += (
                    "Our menswear is defined by the belief that precision is the highest "
                    "form of luxury. I would recommend:\n\n"
                    "- **Champagne Velvet Blazer** — Neapolitan tailoring at its zenith.\n"
                    "- **Obsidian Merino Turtleneck** — Scottish knitwear, 18.5-micron Merino.\n"
                    "- **Platinum Silk Tie** — Seven-fold Como silk; currently sold out but "
                    "available on waitlist.\n\n"
                    "[RECOMMENDATION: Champagne Velvet Blazer]"
                )
            elif "women" in msg or "dress" in msg or "gown" in msg or "coat" in msg:
                response += (
                    "Our womenswear this season moves between opposing forces — the "
                    "architectural and the fluid. I suggest exploring:\n\n"
                    "- **Obsidian Silk Gown** — Floor-length Mulberry silk; only 2 remaining.\n"
                    "- **Cashmere Winter Coat** — Mongolian cashmere; extremely limited (1 left).\n"
                    "- **Ivory Crepe Midi Dress** — Bias-cut Japanese double-crepe.\n\n"
                    "[RECOMMENDATION: Obsidian Silk Gown]"
                )
            elif "price" in msg or "cost" in msg or "afford" in msg or "budget" in msg:
                response += (
                    "Our collection spans a considered range:\n\n"
                    "- **Accessories** from $250 (Platinum Silk Tie) to $4,500 (Sapphire Pendant)\n"
                    "- **Ready-to-Wear** from $680 (Merino Turtleneck) to $3,200 (Cashmere Coat)\n\n"
                    "Each piece represents a singular cost-per-wear proposition — "
                    "heirlooms do not depreciate. May I guide you toward something specific?"
                )
            elif "stock" in msg or "available" in msg or "sold out" in msg:
                response += (
                    "Current availability highlights:\n\n"
                    "- **Obsidian Silk Gown** — 2 remaining\n"
                    "- **Cashmere Winter Coat** — Last piece\n"
                    "- **Sapphire Pendant** — 3 remaining\n"
                    "- **Platinum Silk Tie** — Currently sold out\n\n"
                    "I recommend reserving limited pieces at your earliest convenience. "
                    "Shall I assist you with that?"
                )
            elif "ship" in msg or "deliver" in msg or "dispatch" in msg:
                response += (
                    "AURELIA offers complimentary white-glove delivery worldwide. "
                    "Each order is wrapped in archival tissue, sealed with our wax stamp, "
                    "and dispatched via insured courier within 48 hours of payment confirmation. "
                    "Estimated delivery: 2–5 business days globally."
                )
            elif "return" in msg or "exchange" in msg or "refund" in msg:
                response += (
                    "We offer a 14-day return window for unworn pieces in their original "
                    "packaging. Bespoke or monogrammed items are final sale. "
                    "To arrange a return, contact concierge@aurelia-luxury.com and "
                    "your dedicated concierge will coordinate collection."
                )
            else:
                response += (
                    "The intersection of avant-garde aesthetics and timeless craftsmanship "
                    "defines our collection. You may ask me about sizing, materials, "
                    "availability, care, shipping, or specific pieces — I am entirely "
                    "at your disposal."
                )

            await websocket.send_text(response)

    except WebSocketDisconnect:
        manager.disconnect(websocket)


# Mount static files (frontend)
frontend_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), "frontend")
if os.path.exists(frontend_path):
    app.mount("/", StaticFiles(directory=frontend_path, html=True), name="frontend")