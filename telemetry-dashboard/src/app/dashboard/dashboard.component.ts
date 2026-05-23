import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../api.service';
import { BaseChartDirective } from 'ng2-charts';
import { ChartConfiguration, ChartOptions } from 'chart.js';
import { Subject, interval } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, BaseChartDirective],
  template: `
    <div class="app-layout">
      <!-- SIDEBAR -->
      <aside class="sidebar">
        <div class="sidebar-header">
          <span class="logo-icon">🚀</span>
          <span class="logo-text">Tele<span>SaaS</span></span>
        </div>
        
        <nav class="menu">
          <button [class.active]="activeTab === 'general'" (click)="activeTab = 'general'">📈 Огляд</button>
          <button [class.active]="activeTab === 'clicks'" (click)="activeTab = 'clicks'">🖱️ Аналіз кліків</button>
          <button [class.active]="activeTab === 'builder'" (click)="activeTab = 'builder'">🛠️ Конструктор</button>
          <button [class.active]="activeTab === 'funnels'" (click)="activeTab = 'funnels'">🌪️ Мої воронки</button>
          <button [class.active]="activeTab === 'script'" (click)="activeTab = 'script'">💻 Інтеграція</button>
        </nav>

        <button class="logout-btn" (click)="logout()">Вийти</button>
      </aside>

      <!-- MAIN CONTENT -->
      <main class="main-content">
        <header class="top-bar">
          <h1>{{ getTitle() }}</h1>
          <div class="badge">AppId: {{ appId }}</div>
        </header>

        <div class="content-scroll">
          
          <!-- ТАБ: ОГЛЯД -->
          <div *ngIf="activeTab === 'general'" class="fade-in">
            <div class="stats-grid">
              <div class="stat-card">
                <span class="label">Всього подій</span>
                <div class="value">{{ stats?.totalEvents || 0 }}</div>
              </div>
              <div class="stat-card">
                <span class="label">Унікальні сесії</span>
                <div class="value text-blue">{{ stats?.uniqueUsers || 0 }}</div>
              </div>
            </div>
            <div class="shadow-card">
              <h3>Активність за тиждень</h3>
              <div style="height: 300px;">
                <canvas baseChart [data]="lineChartData" [options]="lineChartOptions" [type]="'line'"></canvas>
              </div>
            </div>
          </div>

          <!-- ТАБ: ТАБЛИЦЯ КЛІКІВ -->
          <div *ngIf="activeTab === 'clicks'" class="fade-in">
            <div class="shadow-card">
              <table class="modern-table">
                <thead><tr><th>Елемент (Кнопка / Поле)</th><th>Сторінка</th><th>Кількість</th></tr></thead>
                <tbody>
                  <tr *ngFor="let item of clickStats">
                    <td><span class="el-badge">{{ item.element }}</span></td>
                    <td><code>{{ item.url }}</code></td>
                    <td><strong>{{ item.clicks }}</strong></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <!-- ТАБ: КОНСТРУКТОР (No-Code Builder) -->
          <div *ngIf="activeTab === 'builder'" class="fade-in">
            <div class="builder-grid">
              <div class="shadow-card">
                <h3>1. Доступні події</h3>
                <p class="hint">Натисніть на подію, щоб додати її у воронку.</p>
                <div class="source-list">
                  <div *ngFor="let el of availableElements" class="source-item" (click)="addStep(el.element)">
                    {{ el.element }} <span>➕</span>
                  </div>
                </div>
              </div>

              <div class="shadow-card">
                <h3>2. Конфігурація воронки</h3>
                <input class="modern-input" [(ngModel)]="newFunnelName" placeholder="Назва воронки (напр. Шлях реєстрації)">
                
                <div class="drop-zone">
                  <div *ngFor="let step of selectedSteps; let i = index" class="step-pill">
                    <span class="num">{{ i + 1 }}</span> {{ step }}
                    <button (click)="removeStep(i)" class="remove-btn">✕</button>
                  </div>
                  <div *ngIf="selectedSteps.length === 0" class="empty-hint">Виберіть події зліва</div>
                </div>

                <button class="save-btn" [disabled]="!newFunnelName || selectedSteps.length < 2" (click)="saveFunnel()">
                  💾 Зберегти воронку
                </button>
              </div>
            </div>
          </div>

          <!-- ТАБ: МОЇ ВОРОНКИ (З ПЕРЕМИКАЧЕМ РЕЖИМІВ) -->
          <div *ngIf="activeTab === 'funnels'" class="fade-in">
            
            <div class="mode-switch shadow-card">
              <span class="mode-label">📊 Режим аналізу даних:</span>
              <div class="btn-group">
                <button [class.active]="funnelMode === 'unique'" (click)="setFunnelMode('unique')">👤 Унікальні люди</button>
                <button [class.active]="funnelMode === 'total'" (click)="setFunnelMode('total')">🖱️ Всього кліків</button>
              </div>
            </div>

            <!-- Стан завантаження -->
            <div *ngIf="loadingFunnels" class="loader-container">
               <div class="spinner"></div>
               <p>Оновлення воронок...</p>
            </div>

            <!-- Самі воронки -->
            <ng-container *ngIf="!loadingFunnels">
              <div *ngFor="let f of customFunnels" class="shadow-card funnel-card">
                <h3>{{ f.funnelName }}</h3>
                <div class="funnel-viz">
                  <div *ngFor="let step of f.data; let i = index" class="funnel-step">
                    <div class="bar" [style.width.%]="100 - (i * 15)">
                      <span>{{ step.stepName }}</span>
                      <strong>{{ step.count }} {{ funnelMode === 'unique' ? 'кор.' : 'кл.' }}</strong>
                    </div>
                    <div class="conv" *ngIf="i < f.data.length - 1">
                      ▼ Конверсія: {{ getConv(f.data[i].count, f.data[i+1].count) }}%
                    </div>
                  </div>
                </div>
              </div>
              <div *ngIf="customFunnels.length === 0" class="empty-state">Створіть свою першу воронку в конструкторі</div>
            </ng-container>
          </div>

          <!-- ТАБ: СКРИПТ -->
          <div *ngIf="activeTab === 'script'" class="fade-in shadow-card">
            <h3>🚀 Підключення до сайту</h3>
            <pre><code>&lt;script&gt;
  window.TeleAppId = "{{ appId }}";
  (function() &#123;
    var s = document.createElement('script');
    s.src = "https://localhost:7236/tracker.js";
    s.async = true;
    document.head.appendChild(s);
  &#125;)();
&lt;/script&gt;</code></pre>
          </div>

        </div>
      </main>
    </div>
  `,
  styles: [`
    :host { --primary: #4361ee; --bg: #f8f9fc; --dark: #1e1e2d; --text: #2d3436; }
    .app-layout { display: flex; height: 100vh; background: var(--bg); font-family: 'Inter', sans-serif; color: var(--text); }
    
    .sidebar { width: 260px; background: var(--dark); color: white; padding: 25px; display: flex; flex-direction: column; box-shadow: 4px 0 10px rgba(0,0,0,0.1); }
    .sidebar-header { padding-bottom: 40px; font-size: 24px; font-weight: 800; display: flex; align-items: center; gap: 10px; }
    .sidebar-header span { color: var(--primary); }
    .menu { flex-grow: 1; display: flex; flex-direction: column; gap: 10px; }
    .menu button { 
      background: none; border: none; color: #a2a3b7; padding: 12px 15px; text-align: left; 
      cursor: pointer; border-radius: 12px; font-size: 15px; transition: 0.3s;
    }
    .menu button:hover { background: rgba(255,255,255,0.05); color: white; }
    .menu button.active { background: var(--primary); color: white; box-shadow: 0 4px 15px rgba(67, 97, 238, 0.4); }
    .logout-btn { background: #ff4757; color: white; border: none; padding: 12px; border-radius: 10px; cursor: pointer; font-weight: bold; }

    .main-content { flex-grow: 1; display: flex; flex-direction: column; overflow: hidden; }
    .top-bar { background: white; padding: 20px 40px; border-bottom: 1px solid #e3e6f0; display: flex; justify-content: space-between; align-items: center; }
    .top-bar h1 { margin: 0; font-size: 20px; font-weight: 700; }
    .content-scroll { padding: 30px 40px; overflow-y: auto; flex-grow: 1; }

    /* Mode Switcher */
    .mode-switch { display: flex; align-items: center; justify-content: center; gap: 20px; padding: 15px; margin-bottom: 25px; background: white; border-radius: 15px; border: 1px solid #edf2f7; }
    .btn-group { display: flex; background: #f1f5f9; padding: 6px; border-radius: 14px; border: 1px solid #e2e8f0; }
    .btn-group button { border: none; padding: 10px 24px; border-radius: 10px; cursor: pointer; font-size: 14px; transition: 0.2s; background: transparent; color: #64748b; }
    .btn-group button.active { background: white; color: var(--primary); font-weight: 700; box-shadow: 0 4px 10px rgba(67, 97, 238, 0.15); }

    /* Loader & Spinner */
    .loader-container { text-align: center; padding: 50px; color: var(--primary); }
    .spinner { width: 40px; height: 40px; border: 4px solid #f3f3f3; border-top: 4px solid var(--primary); border-radius: 50%; animation: spin 1s linear infinite; margin: 0 auto 15px; }
    @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }

    /* Cards */
    .shadow-card { background: white; padding: 30px; border-radius: 15px; box-shadow: 0 10px 25px rgba(0,0,0,0.05); margin-bottom: 25px; }
    .stats-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 25px; margin-bottom: 25px; }
    .stat-card { background: white; padding: 30px; border-radius: 15px; box-shadow: 0 4px 6px rgba(0,0,0,0.02); border-left: 5px solid var(--primary); }
    .stat-card .value { font-size: 32px; font-weight: 800; margin-top: 5px; }

    /* Builder */
    .builder-grid { display: grid; grid-template-columns: 1fr 1.2fr; gap: 25px; }
    .source-list { height: 400px; overflow-y: auto; display: flex; flex-direction: column; gap: 8px; }
    .source-item { background: #f8f9fa; padding: 12px 15px; border-radius: 10px; border: 1px solid #e3e6f0; cursor: pointer; display: flex; justify-content: space-between; transition: 0.2s; }
    .source-item:hover { border-color: var(--primary); transform: translateX(5px); }
    .modern-input { width: 100%; padding: 14px; border: 2px solid #f1f3f9; border-radius: 10px; margin-bottom: 20px; font-size: 16px; outline: none; box-sizing: border-box; }
    .drop-zone { background: #f8f9fc; border: 2px dashed #d1d3e2; border-radius: 12px; min-height: 200px; padding: 20px; margin-bottom: 20px; }
    .step-pill { background: var(--primary); color: white; padding: 12px 18px; border-radius: 10px; margin-bottom: 10px; display: flex; align-items: center; justify-content: space-between; }
    .num { background: rgba(255,255,255,0.3); border-radius: 50%; width: 24px; height: 24px; display: inline-flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 700; margin-right: 10px; }
    .remove-btn { background: rgba(255,255,255,0.2); border: none; color: white; border-radius: 6px; cursor: pointer; padding: 4px 8px; }
    .empty-hint { color: #b7b9cc; text-align: center; padding: 20px; }
    .save-btn { width: 100%; background: #1cc88a; color: white; border: none; padding: 16px; border-radius: 10px; font-weight: 800; cursor: pointer; font-size: 15px; }
    .save-btn:disabled { opacity: 0.5; cursor: not-allowed; }
    .hint { color: #b7b9cc; font-size: 13px; margin-bottom: 15px; }

    /* Funnel Viz */
    .funnel-viz { display: flex; flex-direction: column; align-items: center; }
    .funnel-step { display: flex; flex-direction: column; align-items: center; margin-bottom: 10px; width: 100%; }
    .bar { background: var(--primary); color: white; padding: 18px 25px; border-radius: 12px; display: flex; justify-content: space-between; align-items: center; transition: width 0.5s; min-width: 320px; }
    .conv { margin: 15px 0; font-weight: 800; color: var(--primary); background: #f0f3ff; padding: 5px 15px; border-radius: 20px; font-size: 13px; }

    .modern-table { width: 100%; border-collapse: collapse; }
    .modern-table td, .modern-table th { text-align: left; padding: 15px; border-bottom: 1px solid #f1f3f9; }
    .modern-table th { font-weight: 700; color: #6c7293; font-size: 13px; text-transform: uppercase; }
    .el-badge { background: #eaecf4; padding: 5px 12px; border-radius: 8px; font-weight: 600; font-size: 14px; }
    .badge { background: #eaecf4; padding: 6px 14px; border-radius: 8px; font-size: 13px; font-weight: 600; color: #6c7293; }
    .fade-in { animation: fadeIn 0.4s ease-out; }
    @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
    pre { background: #1a1a2e; color: #e2e8f0; padding: 25px; border-radius: 15px; overflow-x: auto; border-left: 5px solid var(--primary); }
    .empty-state { text-align: center; color: #b7b9cc; padding: 40px; font-size: 16px; }
  `]
})
export class DashboardComponent implements OnInit, OnDestroy {
  activeTab = 'general';
  appId = '';
  stats: any;
  clickStats: any[] = [];
  availableElements: any[] = [];
  customFunnels: any[] = [];
  loadingFunnels = false;

  funnelMode: 'unique' | 'total' = 'unique';

  // Builder
  newFunnelName = '';
  selectedSteps: string[] = [];

  // Для знищення підписок при OnDestroy
  private destroy$ = new Subject<void>();

  // Chart — оголошуємо як окремий об'єкт щоб замінювати повністю
  public lineChartData: ChartConfiguration<'line'>['data'] = {
    datasets: [{
      data: [],
      label: 'Події',
      borderColor: '#4361ee',
      tension: 0.4,
      fill: true,
      backgroundColor: 'rgba(67, 97, 238, 0.1)'
    }],
    labels: []
  };
  public lineChartOptions: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } }
  };

  constructor(private api: ApiService, private cdr: ChangeDetectorRef) {}

  ngOnInit() {
    this.appId = this.api.getAppId() || '';
    this.loadData();

    // Авто-оновлення кожні 30 секунд — через takeUntil не накопичується
    interval(30000)
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.api.getStats().subscribe(res => this.stats = res);
        this.api.getClickStats().subscribe(res => this.clickStats = res);
      });
  }

  ngOnDestroy() {
    // Знищуємо всі підписки при закритті компонента
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadData() {
    this.api.getStats()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => this.stats = res,
        error: (err) => console.error('Stats error:', err)
      });

    this.api.getClickStats()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.clickStats = res ?? [];
          this.availableElements = res ?? [];
        },
        error: (err) => console.error('Clicks error:', err)
      });

    // ВАЖЛИВО: створюємо новий об'єкт — Chart.js не реагує на мутацію масивів
    this.api.getDailyChart()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.lineChartData = {
            labels: res.map((x: any) => x.date),
            datasets: [{
              data: res.map((x: any) => x.count),
              label: 'Події',
              borderColor: '#4361ee',
              tension: 0.4,
              fill: true,
              backgroundColor: 'rgba(67, 97, 238, 0.1)'
            }]
          };
          // Примусова детекція змін для оновлення графіка
          this.cdr.detectChanges();
        },
        error: (err) => console.error('Chart error:', err)
      });

    this.loadFunnels();
  }

  loadFunnels() {
    this.loadingFunnels = true;
    this.customFunnels = [];

    this.api.getCustomFunnels(this.funnelMode)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.customFunnels = res ?? [];
          this.loadingFunnels = false;
        },
        error: (err) => {
          console.error('Funnels error:', err);
          this.customFunnels = [];
          this.loadingFunnels = false; // ЗАВЖДИ скидати — інакше вічний спінер
        }
      });
  }

  setFunnelMode(mode: 'unique' | 'total') {
    if (this.funnelMode === mode) return;
    this.funnelMode = mode;
    this.loadFunnels();
  }

  addStep(name: string) { this.selectedSteps.push(name); }
  removeStep(index: number) { this.selectedSteps.splice(index, 1); }

  saveFunnel() {
    const funnel = { name: this.newFunnelName, steps: this.selectedSteps };
    this.api.saveCustomFunnel(funnel)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          alert('Воронку успішно створено!');
          this.activeTab = 'funnels';
          this.loadFunnels();
          this.selectedSteps = [];
          this.newFunnelName = '';
        },
        error: (err) => {
          alert('Помилка збереження воронки');
          console.error('Save funnel error:', err);
        }
      });
  }

  getConv(curr: number, next: number) {
    if (curr === 0) return 0;
    return Math.round((next / curr) * 100);
  }

  getTitle() {
    const map: any = {
      general: 'Загальний огляд',
      clicks: 'Аналіз кліків',
      builder: 'Конструктор',
      funnels: 'Аналіз конверсії',
      script: 'Код інтеграції'
    };
    return map[this.activeTab];
  }

  logout() { this.api.logout(); }
}