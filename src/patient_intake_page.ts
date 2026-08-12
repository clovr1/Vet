import { getPatientById, updatePatientVitals, updatePatientStatus, addMedicalRecord, subscribeClinicalNotes, subscribeMedications } from './firebase';
import { initSidebarProfile, renderSidebar, renderTopNav } from './auth';
declare const lucide: { createIcons: () => void };

const urlParams = new URLSearchParams(window.location.search);
const patientId = urlParams.get('id');

function showToast(message: string) {
  const toast = document.getElementById('toast');
  const toastMessage = document.getElementById('toastMessage');
  if (toast && toastMessage) {
    toastMessage.textContent = message;
    toast.classList.remove('translate-y-20', 'opacity-0');
    toast.classList.add('translate-y-0', 'opacity-100');
    setTimeout(() => {
      toast.classList.add('translate-y-20', 'opacity-0');
      toast.classList.remove('translate-y-0', 'opacity-100');
    }, 3000);
  }
}

function getSpeciesIcon(species: string): string {
  const s = (species || '').toLowerCase();
  if (s.includes('kucing') || s.includes('cat') || s.includes('feline')) return 'cat';
  if (s.includes('anjing') || s.includes('dog') || s.includes('canine')) return 'dog';
  if (s.includes('kelinci') || s.includes('rabbit')) return 'rabbit';
  return 'paw-print';
}

function renderMainContent(patient: any) {
  const mainContent = document.getElementById('main-content');
  if (!mainContent) return;

  const statusClass = patient.status === 'Kritis' ? 'bg-red-100 text-red-700 border border-red-200'
    : patient.status === 'Sedang' ? 'bg-amber-100 text-amber-700 border border-amber-200'
    : 'bg-emerald-100 text-emerald-700 border border-emerald-200';

  const speciesIcon = getSpeciesIcon(patient.species);

  const weightVal = patient.weight?.replace(' kg', '') || '';
  const tempVal = patient.temperature?.replace(' °C', '') || '';
  const heartVal = patient.heart_rate?.replace(' bpm', '') || '';
  const isTerdaftar = patient.status === 'Terdaftar';
  const isMenunggu = patient.status === 'Menunggu Pemeriksaan';
  const ro = isTerdaftar ? 'readonly' : '';
  const roClass = isTerdaftar ? 'bg-slate-50 cursor-default' : '';
  const anamnesaRo = isMenunggu ? '' : 'readonly';
  const anamnesaRoClass = isMenunggu ? '' : 'bg-slate-50 cursor-default';

  mainContent.innerHTML = `
    <!-- Back Button -->
    <div class="mb-4">
      <a href="fo_patients.html" class="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-text-muted hover:text-text hover:bg-slate-100 rounded-lg transition-colors">
        <i data-lucide="arrow-left" class="w-4 h-4"></i> Kembali
      </a>
    </div>

    <!-- Patient Info -->
    <div class="flex items-start gap-4">
      <div class="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center shrink-0">
        <i data-lucide="${speciesIcon}" class="w-6 h-6 text-slate-600"></i>
      </div>
      <div class="flex-1">
        <h1 class="text-xl font-bold text-text">${patient.name}</h1>
        <p class="text-sm text-text-muted mt-0.5">${patient.species} &middot; ${patient.breed || '-'} &middot; ${patient.gender}</p>
        <div class="mt-2">
          <span class="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wide ${statusClass}">
            ${patient.status}
          </span>
        </div>
        <div class="flex gap-6 mt-3 text-sm">
          <div>
            <span class="text-text-muted">Kode: </span>
            <span class="font-mono font-semibold text-text">${patient.code || '-'}</span>
          </div>
          <div>
            <span class="text-text-muted">Usia: </span>
            <span class="font-semibold text-text">${patient.age}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Tipe Kunjungan -->
    <div>
      <h3 class="text-sm font-bold text-text mb-3">Tipe Kunjungan</h3>
      <div class="grid grid-cols-2 gap-3">
        <button type="button" class="type-btn active border-2 border-primary bg-primary/5 rounded-xl px-4 py-3 flex items-center gap-3 transition-all" data-type="reguler" id="typeReguler" ${isTerdaftar ? 'disabled' : ''}>
          <i data-lucide="stethoscope" class="w-5 h-5 text-primary shrink-0"></i>
          <div class="text-left">
            <span class="font-bold text-sm text-text block">REGULER</span>
            <span class="text-[11px] text-text-muted">Konsultasi biasa</span>
          </div>
        </button>
        <button type="button" class="type-btn border-2 border-border bg-white rounded-xl px-4 py-3 flex items-center gap-3 hover:border-slate-300 transition-all" data-type="ranap" id="typeRanap" ${isTerdaftar ? 'disabled' : ''}>
          <i data-lucide="bed-double" class="w-5 h-5 text-slate-400 shrink-0"></i>
          <div class="text-left">
            <span class="font-bold text-sm text-text block">RANAP</span>
            <span class="text-[11px] text-text-muted">Rawat inap</span>
          </div>
        </button>
      </div>
    </div>

    <!-- Vital Signs -->
    <div class="bg-white border border-border rounded-xl p-5">
      <h3 class="text-sm font-bold text-text mb-4">Vital Signs</h3>
      <div class="grid grid-cols-2 gap-4">
        <div>
          <label class="text-xs font-semibold text-text-muted block mb-1.5">Berat Badan</label>
          <div class="flex items-center gap-2">
            <input type="number" id="weightInput" step="0.1" placeholder="0.0" value="${weightVal}" ${ro} class="w-full border border-border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary focus:border-transparent outline-none ${roClass}">
            <span class="text-xs text-text-muted shrink-0">kg</span>
          </div>
        </div>
        <div>
          <label class="text-xs font-semibold text-text-muted block mb-1.5">Suhu Tubuh</label>
          <div class="flex items-center gap-2">
            <input type="number" id="tempInput" step="0.1" placeholder="0.0" value="${tempVal}" ${ro} class="w-full border border-border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary focus:border-transparent outline-none ${roClass}">
            <span class="text-xs text-text-muted shrink-0">&deg;C</span>
          </div>
        </div>
        <div>
          <label class="text-xs font-semibold text-text-muted block mb-1.5">Detak Jantung</label>
          <div class="flex items-center gap-2">
            <input type="number" id="heartRateInput" placeholder="0" value="${heartVal}" ${ro} class="w-full border border-border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary focus:border-transparent outline-none ${roClass}">
            <span class="text-xs text-text-muted shrink-0">bpm</span>
          </div>
        </div>
        <div>
          <label class="text-xs font-semibold text-text-muted block mb-1.5">Pernapasan</label>
          <div class="flex items-center gap-2">
            <input type="number" id="respRateInput" placeholder="0" value="" ${ro} class="w-full border border-border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary focus:border-transparent outline-none ${roClass}">
            <span class="text-xs text-text-muted shrink-0">/min</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Anamnesa (S/O) -->
    <div>
      <h3 class="text-sm font-bold text-text mb-3">ANAMNESA (S/O)</h3>
      <textarea id="anamnesaInput" rows="4" ${anamnesaRo} class="w-full border border-border rounded-xl p-3 text-sm focus:ring-2 focus:ring-primary focus:border-transparent resize-none outline-none ${anamnesaRoClass}" placeholder="Subjective: Keluhan utama pasien&#10;Objective: Hasil pemeriksaan fisik...">${patient.anamnesa || ''}</textarea>
    </div>

    <!-- Riwayat Terkini -->
    <div>
      <h3 class="text-sm font-bold text-text mb-3">Riwayat Terkini</h3>
      <div id="recentHistory" class="bg-white border border-border rounded-xl p-4">
        <p class="text-sm text-text-muted italic">Belum ada riwayat kunjungan sebelumnya</p>
      </div>
    </div>

    <!-- Riwayat Obat & Vaksin -->
    <div>
      <h3 class="text-sm font-bold text-text mb-3">Riwayat Obat & Vaksin</h3>
      <div id="medHistory" class="bg-white border border-border rounded-xl p-4">
        <p class="text-sm text-text-muted italic">Belum ada riwayat obat atau vaksin</p>
      </div>
    </div>
    <!-- Action Buttons -->
    ${patient.status === 'Menunggu Pemeriksaan' ? `
    <div class="flex items-center justify-end gap-3 pt-2 pb-4">
      <a href="fo_patients.html" class="px-5 py-2.5 text-sm font-semibold text-text-muted hover:text-text hover:bg-slate-100 rounded-lg transition-colors">
        Batal
      </a>
      <button type="button" id="saveBtn" class="inline-flex items-center gap-2 px-6 py-2.5 text-white text-sm font-semibold rounded-lg transition-colors shadow-sm" style="background: var(--color-primary);">
        <i data-lucide="save" class="w-4 h-4"></i>
        Simpan & Kirim ke Dokter
      </button>
    </div>
    ` : ''}
  `;

  lucide.createIcons();
  if (patient.status !== 'Terdaftar') setupEventListeners(patient);
  loadHistory(patient);
}

function loadHistory(patient: any) {
  const unsub1 = subscribeClinicalNotes(patient.id, (notes: any[]) => {
    const container = document.getElementById('recentHistory');
    if (!container) return;
    if (notes.length === 0) {
      container.innerHTML = '<p class="text-sm text-text-muted italic">Belum ada riwayat kunjungan sebelumnya</p>';
      return;
    }
    container.innerHTML = notes.slice(0, 5).map((n: any) => `
      <div class="flex items-start gap-3 py-2 border-b border-border last:border-0">
        <div class="w-8 h-8 rounded-full bg-primary-soft text-primary flex items-center justify-center shrink-0 text-[10px] font-bold">
          <i data-lucide="file-text" class="w-3.5 h-3.5"></i>
        </div>
        <div class="flex-1 min-w-0">
          <p class="text-sm font-semibold text-text">${n.title || 'Kunjungan'}</p>
          <p class="text-[11px] text-text-muted mt-0.5">${n.note_date || ''} &middot; ${n.detail?.substring(0, 80) || ''}</p>
        </div>
      </div>
    `).join('');
    lucide.createIcons();
  });

  const unsub2 = subscribeMedications(patient.id, (meds: any[]) => {
    const container = document.getElementById('medHistory');
    if (!container) return;
    if (meds.length === 0) {
      container.innerHTML = '<p class="text-sm text-text-muted italic">Belum ada riwayat obat atau vaksin</p>';
      return;
    }
    container.innerHTML = meds.slice(0, 5).map((m: any) => `
      <div class="flex items-center gap-3 py-2 border-b border-border last:border-0">
        <div class="w-8 h-8 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
          <i data-lucide="pill" class="w-3.5 h-3.5"></i>
        </div>
        <div class="flex-1 min-w-0">
          <p class="text-sm font-semibold text-text">${m.name || '-'}</p>
          <p class="text-[11px] text-text-muted mt-0.5">${m.dose || ''}</p>
        </div>
      </div>
    `).join('');
    lucide.createIcons();
  });
}

function setupEventListeners(patient: any) {
  const typeReguler = document.getElementById('typeReguler');
  const typeRanap = document.getElementById('typeRanap');
  const saveBtn = document.getElementById('saveBtn');

  if (typeReguler && typeRanap) {
    typeReguler.addEventListener('click', () => {
      typeReguler.classList.add('active', 'border-primary', 'bg-primary/5');
      typeReguler.classList.remove('border-border', 'bg-white');
      typeRanap.classList.remove('active', 'border-primary', 'bg-primary/5');
      typeRanap.classList.add('border-border', 'bg-white');
      lucide.createIcons();
    });
    typeRanap.addEventListener('click', () => {
      typeRanap.classList.add('active', 'border-primary', 'bg-primary/5');
      typeRanap.classList.remove('border-border', 'bg-white');
      typeReguler.classList.remove('active', 'border-primary', 'bg-primary/5');
      typeReguler.classList.add('border-border', 'bg-white');
      lucide.createIcons();
    });
  }

  if (saveBtn) {
    saveBtn.addEventListener('click', async () => {
      (saveBtn as HTMLButtonElement).disabled = true;
      (saveBtn as HTMLButtonElement).innerHTML = '<span class="animate-spin mr-1">&#8987;</span> Menyimpan...';

      const weight = (document.getElementById('weightInput') as HTMLInputElement)?.value || '';
      const temp = (document.getElementById('tempInput') as HTMLInputElement)?.value || '';
      const heartRate = (document.getElementById('heartRateInput') as HTMLInputElement)?.value || '';
      const respRate = (document.getElementById('respRateInput') as HTMLInputElement)?.value || '';
      const isRanap = typeRanap?.classList.contains('active');
      const anamnesa = (document.getElementById('anamnesaInput') as HTMLTextAreaElement)?.value || '';

      if (!weight || !temp || !heartRate) {
        alert('Mohon isi semua data vital signs (berat badan, suhu, detak jantung).');
        (saveBtn as HTMLButtonElement).disabled = false;
        (saveBtn as HTMLButtonElement).innerHTML = '<i data-lucide="save" class="w-4 h-4"></i> Simpan & Kirim ke Dokter';
        lucide.createIcons();
        return;
      }

      if (!anamnesa.trim()) {
        alert('Mohon isi anamnesa (S/O).');
        (saveBtn as HTMLButtonElement).disabled = false;
        (saveBtn as HTMLButtonElement).innerHTML = '<i data-lucide="save" class="w-4 h-4"></i> Simpan & Kirim ke Dokter';
        lucide.createIcons();
        return;
      }

      try {
        await updatePatientVitals(patient.id, {
          weight: `${weight} kg`,
          temperature: `${temp} °C`,
          heart_rate: `${heartRate} bpm`,
          anamnesa: anamnesa
        });

        await updatePatientStatus(patient.id, 'Terdaftar');

        await addMedicalRecord({
          patient_id: patient.id,
          mrn: patient.code || '',
          patient_name: patient.name,
          date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
          time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
          subjective: anamnesa,
          objective: '',
          diagnosis: [],
          treatments: [],
          doctor_name: '-',
          doctor_initials: 'FD',
          notes: isRanap ? 'Rawat Inap' : 'Reguler'
        });

        showToast('Data intake berhasil disimpan!');
        setTimeout(() => {
          window.location.href = 'fo_patients.html';
        }, 1500);
      } catch (err) {
        console.error('Error saving intake:', err);
        alert('Gagal menyimpan data intake.');
        (saveBtn as HTMLButtonElement).disabled = false;
        (saveBtn as HTMLButtonElement).innerHTML = '<i data-lucide="save" class="w-4 h-4"></i> Simpan & Kirim ke Dokter';
        lucide.createIcons();
        lucide.createIcons();
      }
    });
  }
}

async function init() {
  initSidebarProfile();
  renderSidebar('fo_patients.html');
  renderTopNav('Intake Pasien', { label: 'Daftar Pasien', href: 'fo_patients.html' });

  if (!patientId) {
    alert('No patient ID provided');
    window.location.href = 'fo_patients.html';
    return;
  }

  try {
    const patient = await getPatientById(patientId);
    if (patient) {
      renderMainContent(patient);
    } else {
      alert('Patient not found');
      window.location.href = 'fo_patients.html';
    }
  } catch (err) {
    console.error('Error loading patient:', err);
    alert('Error loading patient data');
  }
}

init();
