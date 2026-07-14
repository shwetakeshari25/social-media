/**
 * Interactive Neural Network Canvas Background
 * Handles floating particles and connecting lines that respond to cursor movement and theme changes.
 */

class NeuralBackground {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        if (!this.canvas) return;
        this.ctx = this.canvas.getContext('2d');
        
        this.particles = [];
        this.particleCount = 60;
        this.connectionDistance = 120;
        this.mouse = { x: null, y: null, radius: 150 };
        this.isDark = true;
        
        this.init();
        this.animate();
        
        window.addEventListener('resize', () => this.resize());
        window.addEventListener('mousemove', (e) => this.handleMouseMove(e));
        window.addEventListener('mouseleave', () => this.handleMouseLeave());
        
        // Listen for theme transitions
        const observer = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
                if (mutation.attributeName === 'class') {
                    this.updateTheme();
                }
            });
        });
        observer.observe(document.body, { attributes: true });
        this.updateTheme();
    }

    init() {
        this.resize();
        this.particles = [];
        for (let i = 0; i < this.particleCount; i++) {
            this.particles.push(this.createParticle());
        }
    }

    resize() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
        // Adjust particle density based on screen size
        this.particleCount = Math.min(60, Math.floor((this.canvas.width * this.canvas.height) / 25000));
    }

    createParticle() {
        return {
            x: Math.random() * this.canvas.width,
            y: Math.random() * this.canvas.height,
            vx: (Math.random() - 0.5) * 0.5,
            vy: (Math.random() - 0.5) * 0.5,
            radius: Math.random() * 2.5 + 1.5,
            color: this.getParticleColor()
        };
    }

    getParticleColor() {
        if (this.isDark) {
            // Neon cyan, purple, or magenta
            const colors = ['rgba(99, 102, 241, ', 'rgba(168, 85, 247, ', 'rgba(6, 182, 212, '];
            return colors[Math.floor(Math.random() * colors.length)];
        } else {
            // Soft lavender, blue, or sky blue
            const colors = ['rgba(79, 70, 229, ', 'rgba(124, 58, 237, ', 'rgba(8, 145, 178, '];
            return colors[Math.floor(Math.random() * colors.length)];
        }
    }

    updateTheme() {
        this.isDark = !document.body.classList.contains('light-theme');
        this.particles.forEach(p => {
            p.color = this.getParticleColor();
        });
    }

    handleMouseMove(e) {
        this.mouse.x = e.clientX;
        this.mouse.y = e.clientY;
    }

    handleMouseLeave() {
        this.mouse.x = null;
        this.mouse.y = null;
    }

    draw() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        // Draw connection lines
        for (let i = 0; i < this.particles.length; i++) {
            const p1 = this.particles[i];
            
            // Connect to other particles
            for (let j = i + 1; j < this.particles.length; j++) {
                const p2 = this.particles[j];
                const dx = p1.x - p2.x;
                const dy = p1.y - p2.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                
                if (dist < this.connectionDistance) {
                    const alpha = (1 - dist / this.connectionDistance) * (this.isDark ? 0.18 : 0.08);
                    this.ctx.beginPath();
                    this.ctx.moveTo(p1.x, p1.y);
                    this.ctx.lineTo(p2.x, p2.y);
                    this.ctx.strokeStyle = this.isDark 
                        ? `rgba(139, 92, 246, ${alpha})` // Purple glow lines
                        : `rgba(99, 102, 241, ${alpha})`; // Blue/indigo lines
                    this.ctx.lineWidth = 0.8;
                    this.ctx.stroke();
                }
            }
            
            // Connect to mouse
            if (this.mouse.x !== null) {
                const dx = p1.x - this.mouse.x;
                const dy = p1.y - this.mouse.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < this.mouse.radius) {
                    const alpha = (1 - dist / this.mouse.radius) * 0.35;
                    this.ctx.beginPath();
                    this.ctx.moveTo(p1.x, p1.y);
                    this.ctx.lineTo(this.mouse.x, this.mouse.y);
                    this.ctx.strokeStyle = this.isDark
                        ? `rgba(6, 182, 212, ${alpha})` // Cyan glow line
                        : `rgba(13, 148, 136, ${alpha})`; // Teal line
                    this.ctx.lineWidth = 1.2;
                    this.ctx.stroke();
                }
            }
            
            // Draw particle
            this.ctx.beginPath();
            this.ctx.arc(p1.x, p1.y, p1.radius, 0, Math.PI * 2);
            // Particle alpha changes if closer to mouse
            let particleAlpha = 0.55;
            if (this.mouse.x !== null) {
                const dx = p1.x - this.mouse.x;
                const dy = p1.y - this.mouse.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < this.mouse.radius) {
                    particleAlpha = 0.85;
                }
            }
            
            this.ctx.fillStyle = p1.color + `${particleAlpha})`;
            this.ctx.shadowBlur = this.isDark ? (particleAlpha > 0.6 ? 8 : 4) : 0;
            this.ctx.shadowColor = this.isDark ? 'rgba(168, 85, 247, 0.5)' : 'transparent';
            this.ctx.fill();
            this.ctx.shadowBlur = 0; // Reset shadow
        }
    }

    update() {
        for (let i = 0; i < this.particles.length; i++) {
            const p = this.particles[i];
            p.x += p.vx;
            p.y += p.vy;
            
            // Wall bounce
            if (p.x < 0 || p.x > this.canvas.width) p.vx = -p.vx;
            if (p.y < 0 || p.y > this.canvas.height) p.vy = -p.vy;
            
            // Mouse push
            if (this.mouse.x !== null) {
                const dx = p.x - this.mouse.x;
                const dy = p.y - this.mouse.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < this.mouse.radius) {
                    const force = (this.mouse.radius - dist) / this.mouse.radius;
                    // Push away gently
                    p.x += (dx / dist) * force * 1.5;
                    p.y += (dy / dist) * force * 1.5;
                }
            }
        }
    }

    animate() {
        this.update();
        this.draw();
        requestAnimationFrame(() => this.animate());
    }
}

// Initialize on load
document.addEventListener('DOMContentLoaded', () => {
    window.neuralBg = new NeuralBackground('neural-canvas');
});
