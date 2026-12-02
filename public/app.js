
const prizes = [
  { name: "Mug Eksklusif BanTianYao", emoji: "☕", weight: 3 },
  { name: "Potongan Rp50.000", emoji: "🎁", weight: 2 },
  { name: "Gratis Cheese Fish Fillet", emoji: "🐟", weight: 4 },
  { name: "Gratis Yogurt Buah", emoji: "🥤", weight: 3 }
];

const tilesContainer = document.getElementById("tiles");
const resultSection = document.getElementById("result");
const prizeText = document.getElementById("prize");
const resetButton = document.getElementById("resetButton");

let selectedTile = null;
let currentPrize = null;
let gameFinished = false;

function randomPrize() {
  const totalWeight = prizes.reduce((sum, prize) => sum + prize.weight, 0);
  let random = Math.random() * totalWeight;

  for (const prize of prizes) {
    random -= prize.weight;
    if (random < 0) return prize;
  }

  return prizes[0];
}

function createGame() {
  tilesContainer.innerHTML = "";
  resultSection.classList.add("hidden");

  selectedTile = null;
  gameFinished = false;
  currentPrize = randomPrize();

  for (let i = 0; i < 12; i++) {
    createTile(i + 1);
  }
}

function createTile(number) {
  const tile = document.createElement("div");
  tile.className = "tile";

  const face = document.createElement("div");
  face.className = "tile-face";
  face.innerHTML = `
    <div class="tile-emoji">🎄</div>
    <div class="tile-number">TILE ${number}</div>
  `;

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });

  tile.appendChild(face);
  tile.appendChild(canvas);
  tilesContainer.appendChild(tile);

  const dpr = window.devicePixelRatio || 1;
  const width = tile.clientWidth;
  const height = tile.clientHeight;

  canvas.width = width * dpr;
  canvas.height = height * dpr;

  ctx.scale(dpr, dpr);

  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, "#00bed5");
  gradient.addColorStop(1, "#078b9b");

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 14px Arial";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("GOSOK DI SINI", width / 2, height / 2);

  let drawing = false;
  let lastCheck = 0;

  function activateTile() {
    if (gameFinished) return false;

    if (selectedTile === null) {
      selectedTile = tile;
      tile.classList.add("selected");

      document.querySelectorAll(".tile").forEach(other => {
        if (other !== tile) {
          other.classList.add("locked");
        }
      });

      return true;
    }

    return selectedTile === tile;
  }

  function scratch(event) {
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    ctx.arc(x, y, 20, 0, Math.PI * 2);
    ctx.fill();

    checkScratchProgress();
  }

  function checkScratchProgress() {
    const now = Date.now();
    if (now - lastCheck < 250) return;
    lastCheck = now;

    const pixels = ctx.getImageData(
      0, 0, canvas.width, canvas.height
    ).data;

    let transparent = 0;
    let total = 0;

    for (let i = 3; i < pixels.length; i += 4 * 12) {
      total++;
      if (pixels[i] < 50) transparent++;
    }

    if (transparent / total >= 0.45) {
      revealPrize();
    }
  }

  canvas.addEventListener("pointerdown", event => {
    if (!activateTile()) return;

    drawing = true;
    canvas.setPointerCapture(event.pointerId);
    scratch(event);
  });

  canvas.addEventListener("pointermove", event => {
    if (!drawing || gameFinished) return;
    scratch(event);
  });

  function stopDrawing() {
    drawing = false;
  }

  canvas.addEventListener("pointerup", stopDrawing);
  canvas.addEventListener("pointercancel", stopDrawing);
}

function revealPrize() {
  if (gameFinished) return;

  gameFinished = true;

  const selectedCanvas = selectedTile.querySelector("canvas");
  selectedCanvas.style.display = "none";

  prizeText.textContent = `${currentPrize.emoji} ${currentPrize.name}`;
  resultSection.classList.remove("hidden");
}

resetButton.addEventListener("click", createGame);

createGame();
