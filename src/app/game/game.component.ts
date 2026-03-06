import { Component, ElementRef, ViewChild, AfterViewInit, OnDestroy } from '@angular/core';

interface Platform { x: number; y: number; width: number; height: number; }
interface Coin { x: number; y: number; collected: boolean; }

@Component({
  selector: 'app-game',
  standalone: true,
  template: `<div class="gc"><div class="gh"><h1>Super Mario</h1><div class="sb">Coins: <span id="coinCount">0</span></div></div><canvas #gameCanvas width="800" height="500" tabindex="0"></canvas><p class="ctrl">Arrow keys Move | SPACE Jump | R Restart</p></div>`,
  styles: [`.gc{display:flex;flex-direction:column;align-items:center;padding:20px;background:rgba(0,0,0,0.2);border-radius:16px}.gh{display:flex;justify-content:space-between;width:800px;margin-bottom:10px}.gh h1{font-size:28px;color:#fff}.sb{color:#ffd700;font-weight:bold}canvas{display:block;background:linear-gradient(180deg,#5c94fc,#87ceeb,#90ee90,#8b4513);border:4px solid #654321;border-radius:8px}.ctrl{margin-top:10px;color:rgba(255,255,255,0.9)}`]
})
export class GameComponent implements AfterViewInit, OnDestroy {
  @ViewChild('gameCanvas') canvasRef!: ElementRef<HTMLCanvasElement>;
  private ctx!: CanvasRenderingContext2D;
  private animationId = 0;
  private playerX = 100;
  private playerY = 350;
  private playerWidth = 32;
  private playerHeight = 40;
  private velocityX = 0;
  private velocityY = 0;
  private velocityXMax = 6;
  private acceleration = 0.5;
  private friction = 0.85;
  private gravity = 0.6;
  private jumpForce = -14;
  private onGround = false;
  private facingRight = true;
  private gameOver = false;
  private gameStarted = false;
  private coinsCollected = 0;
  private readonly platforms: Platform[] = [{x:0,y:460,width:800,height:40},{x:100,y:380,width:120,height:20},{x:280,y:320,width:100,height:20},{x:280,y:240,width:80,height:20},{x:420,y:360,width:100,height:20},{x:550,y:280,width:120,height:20},{x:650,y:200,width:100,height:20},{x:700,y:400,width:100,height:20}];
  private coins: Coin[] = [];
  private keys: { [key: string]: boolean } = {};

  private readonly COIN_DEFS = [{x:150,y:340},{x:320,y:280},{x:320,y:200},{x:470,y:320},{x:610,y:240},{x:700,y:160},{x:750,y:360}];

  private docKeyDown = (e: KeyboardEvent) => {
    this.keys[e.code] = true;
    if (e.code === 'Space') e.preventDefault();
    if (!this.gameStarted && (e.code === 'Space' || e.code.startsWith('Arrow'))) this.gameStarted = true;
    if (e.code === 'KeyR') this.restartGame();
  };
  private docKeyUp = (e: KeyboardEvent) => { this.keys[e.code] = false; };
  private canvasClick = () => { if (this.gameOver) this.restartGame(); };

  ngAfterViewInit(): void {
    const canvas = this.canvasRef.nativeElement;
    this.ctx = canvas.getContext('2d')!;
    this.resetCoins();
    canvas.focus();
    document.addEventListener('keydown', this.docKeyDown);
    document.addEventListener('keyup', this.docKeyUp);
    canvas.addEventListener('click', this.canvasClick);
    this.gameLoop();
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.animationId);
    document.removeEventListener('keydown', this.docKeyDown);
    document.removeEventListener('keyup', this.docKeyUp);
    this.canvasRef.nativeElement.removeEventListener('click', this.canvasClick);
  }

  private resetCoins(): void {
    this.coins = this.COIN_DEFS.map(c => ({ x: c.x, y: c.y, collected: false }));
  }

  private restartGame(): void {
    this.playerX = 100; this.playerY = 350;
    this.velocityX = 0; this.velocityY = 0;
    this.onGround = false; this.facingRight = true;
    this.gameOver = false; this.gameStarted = true;
    this.coinsCollected = 0;
    this.resetCoins();
    this.keys = {};
    this.updateCoinDisplay();
  }

  private updateCoinDisplay(): void {
    const el = document.getElementById('coinCount');
    if (el) el.textContent = String(this.coinsCollected);
  }

  private update(): void {
    if (!this.gameStarted || this.gameOver) return;
    if (this.keys['ArrowLeft'] || this.keys['KeyA']) { this.velocityX -= this.acceleration; this.facingRight = false; }
    if (this.keys['ArrowRight'] || this.keys['KeyD']) { this.velocityX += this.acceleration; this.facingRight = true; }
    if ((this.keys['Space'] || this.keys['ArrowUp'] || this.keys['KeyW']) && this.onGround) { this.velocityY = this.jumpForce; this.onGround = false; }
    this.velocityX *= this.friction;
    this.velocityX = Math.max(-this.velocityXMax, Math.min(this.velocityXMax, this.velocityX));
    this.velocityY += this.gravity;
    this.playerX += this.velocityX;
    this.playerY += this.velocityY;
    this.onGround = false;
    for (const p of this.platforms) {
      if (this.collides(this.playerX, this.playerY, this.playerWidth, this.playerHeight, p.x, p.y, p.width, p.height)) {
        const ot = (this.playerY + this.playerHeight) - p.y, ob = (p.y + p.height) - this.playerY;
        const ol = (this.playerX + this.playerWidth) - p.x, or2 = (p.x + p.width) - this.playerX;
        const m = Math.min(ot, ob, ol, or2);
        if (m === ot && this.velocityY > 0) { this.playerY = p.y - this.playerHeight; this.velocityY = 0; this.onGround = true; }
        else if (m === ob && this.velocityY < 0) { this.playerY = p.y + p.height; this.velocityY = 0; }
        else if (m === ol && this.velocityX > 0) { this.playerX = p.x - this.playerWidth; this.velocityX = 0; }
        else if (m === or2 && this.velocityX < 0) { this.playerX = p.x + p.width; this.velocityX = 0; }
      }
    }
    if (this.playerX < 0) { this.playerX = 0; this.velocityX = 0; }
    if (this.playerX + this.playerWidth > 800) { this.playerX = 800 - this.playerWidth; this.velocityX = 0; }
    if (this.playerY > 500) { this.gameOver = true; }
    for (const coin of this.coins) {
      if (!coin.collected && this.collides(this.playerX + 8, this.playerY + 8, this.playerWidth - 16, this.playerHeight - 16, coin.x - 8, coin.y - 8, 24, 24)) {
        coin.collected = true; this.coinsCollected++; this.updateCoinDisplay();
      }
    }
  }

  private collides(x1: number, y1: number, w1: number, h1: number, x2: number, y2: number, w2: number, h2: number): boolean {
    return x1 < x2 + w2 && x1 + w1 > x2 && y1 < y2 + h2 && y1 + h1 > y2;
  }

  private draw(): void {
    const ctx = this.ctx, c = this.canvasRef.nativeElement;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath();
    ctx.arc(100, 60, 30, 0, Math.PI * 2); ctx.arc(130, 60, 35, 0, Math.PI * 2);
    ctx.arc(400, 80, 25, 0, Math.PI * 2); ctx.arc(430, 80, 30, 0, Math.PI * 2);
    ctx.fill();
    for (const p of this.platforms) {
      ctx.fillStyle = '#8b4513'; ctx.fillRect(p.x, p.y, p.width, p.height);
      ctx.strokeStyle = '#654321'; ctx.strokeRect(p.x, p.y, p.width, p.height);
    }
    for (const coin of this.coins) {
      if (!coin.collected) {
        ctx.fillStyle = '#ffd700'; ctx.beginPath();
        ctx.arc(coin.x, coin.y, 10, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.save();
    ctx.translate(this.playerX, this.playerY);
    if (!this.facingRight) ctx.scale(-1, 1);
    ctx.translate(this.facingRight ? 0 : -this.playerWidth, 0);
    ctx.fillStyle = '#e52521'; ctx.fillRect(8, 20, 16, 20);
    ctx.fillStyle = '#0066cc'; ctx.fillRect(6, 24, 10, 16); ctx.fillRect(16, 24, 10, 16);
    ctx.fillStyle = '#ffdbac'; ctx.fillRect(4, 0, 24, 24);
    ctx.fillStyle = '#e52521'; ctx.fillRect(4, 2, 24, 10);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 10px Arial'; ctx.fillText('M', 10, 10);
    ctx.fillStyle = '#000'; ctx.fillRect(10, 12, 3, 3); ctx.fillRect(19, 12, 3, 3);
    ctx.restore();

    if (!this.gameStarted) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(0, 0, 800, 500);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 36px Arial'; ctx.textAlign = 'center';
      ctx.fillText('Super Mario', 400, 200);
      ctx.font = '22px Arial'; ctx.fillText('Press SPACE or Arrow key to Start', 400, 260);
      ctx.textAlign = 'left';
    }

    if (this.gameOver) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, 800, 500);
      ctx.fillStyle = '#ff4444'; ctx.font = 'bold 52px Arial'; ctx.textAlign = 'center';
      ctx.fillText('GAME OVER', 400, 210);
      ctx.fillStyle = '#ffd700'; ctx.font = 'bold 24px Arial';
      ctx.fillText('Coins: ' + this.coinsCollected, 400, 260);
      ctx.fillStyle = '#fff'; ctx.fillRect(275, 290, 250, 55);
      ctx.fillStyle = '#e52521'; ctx.font = 'bold 26px Arial';
      ctx.fillText('▶  RESTART', 400, 326);
      ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.font = '18px Arial';
      ctx.fillText('or press  R', 400, 380);
      ctx.textAlign = 'left';
    }
  }

  private gameLoop = (): void => {
    this.update();
    this.draw();
    this.animationId = requestAnimationFrame(this.gameLoop);
  };
}
