import {
  seedCagesIfEmpty,
  seedInpatientsIfEmpty,
  subscribeInpatients,
  subscribeCages,
  subscribePatients,
  addInpatient,
  updateCage,
  escapeHtml,
  Patient,
  Inpatient,
  Cage
} from './firebase';
import { initSidebarProfile, renderSidebar, getCurrentUser } from './auth';

let allInpatients: Inpatient[] = [];
let allCages: Cage[] = [];
let allPatients: Patient[] = [];
let isDoctor = false;

document.addEventListener('DOMContentLoaded', async () => {
  initSidebarProfile();
  renderSidebar('inpatient.html');
  const user = getCurrentUser();
  isDoctor = user.role === 'doctor';

  try {
    await seedCagesIfEmpty();
    await seedInpatientsIfEmpty();
  } catch (err) {
    console.error('Seed error:', err);
  }

  if ((window as any).lucide) (window as any).lucide.createIcons();

  subscribePatients((patients) => {
    allPatients = patients;
  });

  subscribeCages((cages) => {
    allCages = cages;
    renderStats();
  });

  subscribeInpatients((inpatients) => {
    allInpatients = inpatients;
    renderStats();
    renderPendingRequests();
    renderAdmittedList();
    renderDischargePending();
    renderRecentAdmissions();
  });

  const searchInput = document.getElementById('inpatientSearch') as HTMLInputElement | null;
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      renderAdmittedList();
    });
  }
});

function renderStats() {
  const totalCages = allCages.length;
  const occupiedCages = allCages.filter(c => c.status === 'occupied').length;
  const availableCages = totalCages - occupiedCages;

  const totalEl = document.getElementById('totalCagesCount');
  const occupiedEl = document.getElementById('occupiedCagesCount');
  const availableEl = document.getElementById('availableCagesCount');

  if (totalEl) totalEl.textContent = String(totalCages);
  if (occupiedEl) occupiedEl.textContent = String(occupiedCages);
  if (availableEl) availableEl.textContent = String(availableCages);
}

function renderPendingRequests() {
  const section = document.getElementById('pendingRequestsSection');
  const container = document.getElementById('pendingRequestsList');
  const countEl = document.getElementById('pendingCount');
  if (!section || !container) return;

  const pending = allInpatients.filter(i => i.status === 'Pending');

  if (pending.length === 0) {
    section.classList.add('hidden');
    return;
  }

  section.classList.remove('hidden');
  if (countEl) countEl.textContent = `${pending.length} request menunggu`;

  container.innerHTML = pending.map(p => {
    const emoji = p.species === 'Canine' ? '🐶' : p.species === 'Feline' ? '🐱' : '🐾';
    return `<div class="flex items-center gap-3 p-3 rounded-xl bg-white border border-amber-100 hover:border-amber-200 transition-colors">
      <div class="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center shrink-0">
        <span class="text-sm">${emoji}</span>
      </div>
      <div class="flex-1 min-w-0">
        <div class="flex items-center gap-2">
          <span class="text-xs font-bold text-slate-900">${escapeHtml(p.patient_name)}</span>
          <span class="text-[10px] text-slate-400">${escapeHtml(p.species)}</span>
        </div>
        <p class="text-[11px] text-slate-500 mt-0.5">${escapeHtml(p.diagnosis)} • ${escapeHtml(p.doctor_name)}</p>
      </div>
      <button onclick="openAdmitModal()" class="btn btn-primary text-[11px] py-1.5 px-3 shrink-0">
        <i data-lucide="check" class="w-3 h-3"></i> Admit
      </button>
    </div>`;
  }).join('');

  if ((window as any).lucide) (window as any).lucide.createIcons();
}

function renderAdmittedList() {
  const tbody = document.getElementById('admittedTableBody');
  if (!tbody) return;

  const searchInput = document.getElementById('inpatientSearch') as HTMLInputElement | null;
  const query = (searchInput?.value || '').toLowerCase();

  const filtered = allInpatients.filter(p => {
    if (p.status === 'Pending') return false;
    if (!query) return true;
    return p.patient_name.toLowerCase().includes(query) ||
      p.owner_name.toLowerCase().includes(query) ||
      p.cage_code.toLowerCase().includes(query) ||
      p.diagnosis.toLowerCase().includes(query);
  });

  if (filtered.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" class="p-8 text-center text-slate-400 text-xs">Tidak ada pasien rawat inap.</td></tr>';
    return;
  }

  const statusColors: Record<string, string> = {
    'Stable': 'badge-emerald',
    'Critical': 'badge-red',
    'Recovering': 'badge-amber',
    'Discharge Pending': 'badge-slate'
  };

  tbody.innerHTML = filtered.map(p => {
    const emoji = p.species === 'Canine' ? '🐶' : p.species === 'Feline' ? '🐱' : '🐾';
    const statusCls = statusColors[p.status] || 'badge-slate';
    return `<tr class="hover:bg-slate-50/50 transition-colors">
      <td class="px-4 py-3">
        <div class="flex items-center gap-2.5">
          <div class="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center shrink-0">
            <span class="text-sm">${emoji}</span>
          </div>
          <div>
            <div class="text-sm font-bold text-slate-900">${escapeHtml(p.patient_name)}</div>
            <div class="text-[11px] text-slate-500">${escapeHtml(p.species)} / ${escapeHtml(p.breed)}</div>
          </div>
        </div>
      </td>
      <td class="px-4 py-3 text-xs font-mono font-semibold text-slate-700">${escapeHtml(p.cage_code)}</td>
      <td class="px-4 py-3 text-xs text-slate-600">${escapeHtml(p.admitted_date)}<br><span class="text-[10px] text-slate-400">${escapeHtml(p.admitted_time)}</span></td>
      <td class="px-4 py-3 text-xs text-slate-700">${escapeHtml(p.diagnosis)}</td>
      <td class="px-4 py-3"><span class="badge ${statusCls} text-[10px]">${escapeHtml(p.status)}</span></td>
    </tr>`;
  }).join('');
}

function renderDischargePending() {
  const container = document.getElementById('dischargePendingList');
  if (!container) return;

  const pending = allInpatients.filter(p => p.status === 'Discharge Pending');

  if (pending.length === 0) {
    container.innerHTML = '<div class="p-4 text-center text-slate-400 text-xs">Tidak ada pasien pending discharge.</div>';
    return;
  }

  container.innerHTML = pending.map(p => {
    const emoji = p.species === 'Canine' ? '🐶' : p.species === 'Feline' ? '🐱' : '🐾';
    return `<div class="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100 hover:bg-white transition-colors">
      <div class="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center shrink-0">
        <span class="text-sm">${emoji}</span>
      </div>
      <div class="flex-1 min-w-0">
        <div class="flex items-center justify-between">
          <span class="text-xs font-bold text-slate-900">${escapeHtml(p.patient_name)}</span>
          <span class="text-[10px] text-slate-400">${escapeHtml(p.cage_code)}</span>
        </div>
        <p class="text-[11px] text-slate-500 mt-0.5">${escapeHtml(p.species)}, ${escapeHtml(p.breed)}</p>
      </div>
    </div>`;
  }).join('');
}

function renderRecentAdmissions() {
  const container = document.getElementById('recentAdmissionsList');
  if (!container) return;

  const recent = allInpatients.slice(0, 5);

  if (recent.length === 0) {
    container.innerHTML = '<div class="p-4 text-center text-slate-400 text-xs">Belum ada admisi terbaru.</div>';
    return;
  }

  container.innerHTML = recent.map(p => {
    return `<div class="flex items-start gap-3 p-3 rounded-xl hover:bg-slate-50 transition-colors">
      <div class="w-8 h-8 rounded-full bg-vetgreen-100 flex items-center justify-center shrink-0 mt-0.5">
        <i data-lucide="plus-circle" class="w-4 h-4 text-vetgreen-700"></i>
      </div>
      <div class="flex-1 min-w-0">
        <p class="text-xs font-bold text-slate-800">${escapeHtml(p.patient_name)} admitted to ${escapeHtml(p.ward)}</p>
        <p class="text-[10px] text-slate-400 mt-0.5">${escapeHtml(p.admitted_date)} • ${escapeHtml(p.doctor_name)}</p>
      </div>
    </div>`;
  }).join('');

  if ((window as any).lucide) (window as any).lucide.createIcons();
}

function showToastNotification(msg: string) {
  const toast = document.getElementById('toastNotification');
  const toastText = document.getElementById('toastText');
  if (toast && toastText) {
    toastText.textContent = msg;
    toast.classList.remove('translate-y-20', 'opacity-0', 'pointer-events-none');
    setTimeout(() => { toast.classList.add('translate-y-20', 'opacity-0', 'pointer-events-none'); }, 3000);
  }
}

(window as any).printReport = () => {
  window.print();
};

(window as any).openAdmitModal = () => {
  const requestSelect = document.getElementById('admitRequest') as HTMLSelectElement | null;
  const preview = document.getElementById('admitPreview');

  if (requestSelect) {
    const pending = allInpatients.filter(i => i.status === 'Pending');
    requestSelect.innerHTML = '<option value="" disabled selected>-- Pilih Request --</option>';
    pending.forEach(p => {
      const opt = document.createElement('option');
      opt.value = p.id!;
      opt.textContent = `${p.patient_name} (${p.species}) - ${p.diagnosis}`;
      requestSelect.appendChild(opt);
    });
  }

  if (preview) preview.classList.add('hidden');
  document.getElementById('admitModal')?.classList.remove('hidden');
};

document.getElementById('admitRequest')?.addEventListener('change', (e) => {
  const id = (e.target as HTMLSelectElement).value;
  const req = allInpatients.find(i => i.id === id);
  const preview = document.getElementById('admitPreview');
  if (!req || !preview) return;

  const emoji = req.species === 'Canine' ? '🐶' : req.species === 'Feline' ? '🐱' : '🐾';
  const nameEl = document.getElementById('previewName');
  const speciesEl = document.getElementById('previewSpecies');
  const diagEl = document.getElementById('previewDiagnosis');
  const doctorEl = document.getElementById('previewDoctor');
  const statusEl = document.getElementById('previewStatus');
  const ownerEl = document.getElementById('previewOwner');

  if (nameEl) nameEl.textContent = req.patient_name;
  if (speciesEl) speciesEl.textContent = `${req.species} / ${req.breed}`;
  if (diagEl) diagEl.textContent = req.diagnosis;
  if (doctorEl) doctorEl.textContent = req.doctor_name;
  if (statusEl) statusEl.textContent = req.status;
  if (ownerEl) ownerEl.textContent = req.owner_name;

  preview.classList.remove('hidden');
  if ((window as any).lucide) (window as any).lucide.createIcons();
});

(window as any).closeAdmitModal = () => {
  document.getElementById('admitModal')?.classList.add('hidden');
  (document.getElementById('admitForm') as HTMLFormElement)?.reset();
};

document.getElementById('admitForm')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const requestId = (document.getElementById('admitRequest') as HTMLSelectElement).value;
  const saveBtn = document.getElementById('saveAdmitBtn') as HTMLButtonElement;

  if (!requestId) return;

  const request = allInpatients.find(i => i.id === requestId);
  if (!request) return;

  const occupiedCodes = new Set(allInpatients.filter(i => i.status !== 'Pending').map(i => i.cage_code));
  const availableCages = allCages.filter(c => !occupiedCodes.has(c.code));
  if (availableCages.length === 0) {
    alert('Tidak ada kandang kosong!');
    return;
  }

  const randomCage = availableCages[Math.floor(Math.random() * availableCages.length)];

  if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.innerHTML = '⏳ Memproses...';
  }

  try {
    const now = new Date();
    const dateStr = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    const timeStr = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

    const { updateInpatient, updateCage } = await import('./firebase');
    await updateInpatient(requestId, {
      cage_code: randomCage.code,
      ward: randomCage.ward,
      admitted_date: dateStr,
      admitted_time: timeStr,
      status: 'Stable'
    });

    await updateCage(randomCage.id!, {
      status: 'occupied',
      patient_id: request.patient_id,
      patient_name: request.patient_name,
      species: request.species
    });

    (window as any).closeAdmitModal();
    showToastNotification(`${request.patient_name} berhasil diadmit ke ${randomCage.code} (${randomCage.ward})!`);
  } catch (err) {
    console.error('Admit error:', err);
    alert('Gagal admit pasien.');
  } finally {
    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.innerHTML = '<i data-lucide="check" class="w-4 h-4"></i> Admit (Assign Kandang)';
      if ((window as any).lucide) (window as any).lucide.createIcons();
    }
  }
});
