import { subscribePatients, escapeHtml, Patient } from './firebase';
import { initSidebarProfile, getCurrentUser } from './auth';

let allPatients: Patient[] = [];
let currentPage = 1;
const pageSize = 20;
let selectedOwnerId: string | null = null;

interface OwnerGroup {
  owner_name: string;
  phone: string;
  address: string;
  email?: string;
  pets: Patient[];
  latest_visit: string;
  primary_code: string;
  id: string;
}

let ownerGroups: OwnerGroup[] = [];

function getInitials(name: string): string {
  if (!name) return '??';
  return name.substring(0, 2).toUpperCase();
}

function getSpeciesLabel(species: string): string {
  const s = (species || '').toLowerCase();
  if (s.includes('canine') || s.includes('anjing') || s.includes('dog')) return 'Anjing';
  if (s.includes('feline') || s.includes('kucing') || s.includes('cat')) return 'Kucing';
  if (s.includes('rabbit') || s.includes('kelinci')) return 'Kelinci';
  return species || '-';
}

function getSpeciesBadge(species: string): string {
  const s = (species || '').toLowerCase();
  if (s.includes('canine') || s.includes('anjing') || s.includes('dog')) return 'badge-blue';
  if (s.includes('feline') || s.includes('kucing') || s.includes('cat')) return 'badge-purple';
  if (s.includes('rabbit') || s.includes('kelinci')) return 'badge-amber';
  return 'badge-emerald';
}

function getStatusBadge(status: string): { cls: string; label: string } {
  const s = (status || '').toLowerCase();
  if (s.includes('menunggu')) return { cls: 'badge-amber', label: 'Menunggu Pemeriksaan' };
  if (s.includes('terdaftar')) return { cls: 'badge-blue', label: 'Terdaftar' };
  if (s.includes('dalam')) return { cls: 'badge-purple', label: 'Dalam Pemeriksaan' };
  if (s.includes('rawat')) return { cls: 'badge-red', label: 'Rawat Inap' };
  if (s.includes('boleh') || s.includes('pulang') || s.includes('sehat')) return { cls: 'badge-emerald', label: 'Boleh Pulang' };
  return { cls: 'badge-slate', label: status || '-' };
}

document.addEventListener('DOMContentLoaded', async () => {
  initSidebarProfile();
  const user = getCurrentUser();
  if (user.role === 'doctor') {
    window.location.href = 'patients.html';
    return;
  }

  const searchInput = document.getElementById('searchInput') as HTMLInputElement | null;
  const speciesFilter = document.getElementById('speciesFilter') as HTMLSelectElement | null;
  const statusFilter = document.getElementById('statusFilter') as HTMLSelectElement | null;

  const resetPageAndRender = () => {
    currentPage = 1;
    renderOwnerList();
  };

  if (searchInput) searchInput.addEventListener('keyup', resetPageAndRender);
  if (speciesFilter) speciesFilter.addEventListener('change', resetPageAndRender);
  if (statusFilter) statusFilter.addEventListener('change', resetPageAndRender);

  subscribePatients((patients) => {
    allPatients = patients.sort((a, b) => (a.code || '').localeCompare(b.code || ''));
    buildOwnerGroups();
    renderOwnerList();
    if (selectedOwnerId) {
      const group = ownerGroups.find(g => g.id === selectedOwnerId);
      if (group) renderDetailPanel(group);
    }
  });
});

function buildOwnerGroups() {
  const ownerMap = new Map<string, OwnerGroup>();

  allPatients.forEach(p => {
    const key = (p.owner_name || 'Tanpa Nama').toLowerCase().trim();
    if (!ownerMap.has(key)) {
      ownerMap.set(key, {
        owner_name: p.owner_name || 'Tanpa Nama',
        phone: p.phone || '-',
        address: p.address || '-',
        email: (p as any).email || '',
        pets: [p],
        latest_visit: p.last_visit || '-',
        primary_code: p.code || '#PT-0000',
        id: key
      });
    } else {
      const group = ownerMap.get(key)!;
      group.pets.push(p);
      if (p.phone && p.phone !== '-') group.phone = p.phone;
      if (p.address && p.address !== '-') group.address = p.address;
    }
  });

  ownerGroups = Array.from(ownerMap.values());
}

function getFilteredGroups(): OwnerGroup[] {
  const searchInput = document.getElementById('searchInput') as HTMLInputElement | null;
  const speciesFilter = document.getElementById('speciesFilter') as HTMLSelectElement | null;
  const statusFilter = document.getElementById('statusFilter') as HTMLSelectElement | null;

  const query = (searchInput?.value || '').toLowerCase().trim();
  const speciesVal = (speciesFilter?.value || 'all').toLowerCase();
  const statusVal = (statusFilter?.value || 'all').toLowerCase();

  return ownerGroups.filter(g => {
    const ownerMatch = !query ||
      g.owner_name.toLowerCase().includes(query) ||
      g.phone.toLowerCase().includes(query) ||
      g.address.toLowerCase().includes(query) ||
      g.pets.some(p =>
        p.name.toLowerCase().includes(query) ||
        p.code.toLowerCase().includes(query) ||
        p.breed?.toLowerCase().includes(query) ||
        p.species.toLowerCase().includes(query)
      );

    const speciesMatch = speciesVal === 'all' || g.pets.some(p => p.species.toLowerCase().includes(speciesVal));
    const statusMatch = statusVal === 'all' || g.pets.some(p => p.status.toLowerCase() === statusVal);

    return ownerMatch && speciesMatch && statusMatch;
  });
}

function renderOwnerList() {
  const container = document.getElementById('ownerList');
  const loading = document.getElementById('ownerListLoading');
  if (!container) return;

  if (loading) loading.remove();

  const filtered = getFilteredGroups();
  const totalFiltered = filtered.length;
  const totalPages = Math.ceil(totalFiltered / pageSize) || 1;
  if (currentPage > totalPages) currentPage = totalPages;
  if (currentPage < 1) currentPage = 1;

  const startIdx = (currentPage - 1) * pageSize;
  const endIdx = Math.min(startIdx + pageSize, totalFiltered);
  const pageItems = filtered.slice(startIdx, endIdx);

  updateOwnerListPagination(totalFiltered, startIdx, endIdx, totalPages);

  const existingItems = container.querySelectorAll('.owner-item');
  existingItems.forEach(el => el.remove());

  if (totalFiltered === 0) {
    const empty = document.createElement('div');
    empty.className = 'owner-item p-4 text-center text-muted text-xs';
    empty.textContent = 'Tidak ada data owner';
    container.appendChild(empty);
    return;
  }

  pageItems.forEach(g => {
    const div = document.createElement('div');
    div.className = 'owner-item cursor-pointer border-b border-border-soft' + (selectedOwnerId === g.id ? ' active' : '');
    div.onclick = () => selectOwner(g.id);

    const petNames = g.pets.slice(0, 3).map(p => p.name).join(', ');
    const morePets = g.pets.length > 3 ? ` +${g.pets.length - 3}` : '';
    const initials = g.pets.slice(0, 4).map(p => {
      const name = p.name || '';
      return name.substring(0, 2).toUpperCase();
    });

    div.innerHTML = `
      <div class="px-4 py-3">
        <div class="flex items-center justify-between mb-1">
          <span class="font-semibold text-sm text-text">${escapeHtml(g.owner_name)}</span>
          <span class="font-mono text-[10px] text-text-faint">${escapeHtml(g.primary_code)}</span>
        </div>
        <div class="text-[11px] text-text-muted mb-2">${g.pets.length} Pet${g.pets.length > 1 ? 's' : ''} &middot; ${escapeHtml(petNames)}${morePets}</div>
        <div class="flex gap-1">
          ${initials.map((ini, i) => {
            const colors = ['bg-emerald-100 text-emerald-700', 'bg-amber-100 text-amber-700', 'bg-sky-100 text-sky-700', 'bg-rose-100 text-rose-700'];
            return `<span class="w-6 h-6 rounded-full ${colors[i % colors.length]} flex items-center justify-center text-[9px] font-bold">${ini}</span>`;
          }).join('')}
        </div>
      </div>
    `;

    container.appendChild(div);
  });

  if ((window as any).lucide) {
    (window as any).lucide.createIcons();
  }
}

function selectOwner(id: string) {
  selectedOwnerId = id;
  const group = ownerGroups.find(g => g.id === id);
  if (!group) return;

  document.querySelectorAll('.owner-item').forEach(el => {
    el.classList.remove('active');
  });

  const items = document.querySelectorAll('.owner-item');
  const filtered = getFilteredGroups();
  const startIdx = (currentPage - 1) * pageSize;
  const pageItems = filtered.slice(startIdx, startIdx + pageSize);
  const idx = pageItems.findIndex(g => g.id === id);
  if (idx >= 0 && items[idx]) {
    items[idx].classList.add('active');
  }

  renderDetailPanel(group);
}

function renderDetailPanel(group: OwnerGroup) {
  const container = document.getElementById('detailPanel');
  if (!container) return;

  container.innerHTML = `
    <div class="flex flex-col h-full overflow-y-auto">
      <!-- Owner Header -->
      <div class="px-6 py-5 border-b border-border-soft">
        <div class="flex items-start justify-between">
          <div>
            <h2 class="text-xl font-bold text-text">${escapeHtml(group.owner_name)}</h2>
            <div class="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-xs text-text-muted">
              <span class="inline-flex items-center gap-1.5">
                <i data-lucide="hashtag" class="w-3.5 h-3.5"></i>
                ${escapeHtml(group.primary_code)}
              </span>
              <span class="inline-flex items-center gap-1.5">
                <i data-lucide="phone" class="w-3.5 h-3.5"></i>
                ${escapeHtml(group.phone)}
              </span>
            </div>
          </div>
          <button class="p-2 rounded-lg hover:bg-slate-100 transition-colors text-text-muted hover:text-text">
            <i data-lucide="pencil" class="w-4 h-4"></i>
          </button>
        </div>
      </div>

      <!-- Pets Section -->
      <div class="flex-1 px-6 py-5">
        <div class="flex items-center gap-2 mb-4">
          <i data-lucide="paw-print" class="w-4 h-4 text-primary"></i>
          <h3 class="text-sm font-bold text-text">Registered Pets (${group.pets.length})</h3>
        </div>

        <div class="space-y-4">
          ${group.pets.map(p => renderPetCard(p)).join('')}
        </div>
      </div>
    </div>
  `;

  if ((window as any).lucide) {
    (window as any).lucide.createIcons();
  }
}

function renderPetCard(pet: Patient): string {
  const petInitial = (pet.name || 'P').substring(0, 2).toUpperCase();
  const avatarColors = ['bg-emerald-100 text-emerald-700', 'bg-amber-100 text-amber-700', 'bg-sky-100 text-sky-700', 'bg-rose-100 text-rose-700'];
  const colorIdx = Math.abs(hashCode(pet.name)) % avatarColors.length;

  const pageUrl = pet.status === 'Menunggu Pemeriksaan' ? 'patient_intake.html' : 'patient.html';

  return `
    <div class="border border-border rounded-xl p-4 hover:border-primary hover:shadow-xs transition-all bg-white">
      <div class="flex items-start justify-between mb-3">
        <div class="flex items-center gap-3">
          <div class="w-11 h-11 rounded-full ${avatarColors[colorIdx]} flex items-center justify-center text-sm font-bold">
            ${petInitial}
          </div>
          <div>
            <h4 class="font-bold text-sm text-text">${escapeHtml(pet.name)}</h4>
            <p class="text-[11px] text-text-muted mt-0.5">${escapeHtml(getSpeciesLabel(pet.species))} &middot; ${escapeHtml(pet.breed || '-')} &middot; ${escapeHtml(pet.age || '-')}</p>
          </div>
        </div>
      </div>

      <div class="mb-4">
        <div class="text-[10px] font-bold text-text-faint uppercase tracking-wider mb-1">Last Visit</div>
        <div class="flex items-center gap-1.5 text-xs text-text">
          <i data-lucide="calendar" class="w-3.5 h-3.5 text-text-muted"></i>
          ${escapeHtml(pet.last_visit || '-')}
        </div>
      </div>

      <div class="flex gap-2">
        ${pet.status === 'Menunggu Pemeriksaan' 
          ? `<a href="patient_intake.html?id=${pet.id || ''}" class="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 border border-amber-200 bg-amber-50 text-xs font-semibold rounded-lg text-amber-700 hover:bg-amber-100 transition-colors">
              <i data-lucide="clock" class="w-3.5 h-3.5"></i>
              Menunggu Pemeriksaan
            </a>`
          : pet.status === 'Rawat Inap'
          ? `<a href="patient_intake.html?id=${pet.id || ''}" class="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 border border-red-200 bg-red-50 text-xs font-semibold rounded-lg text-red-700 hover:bg-red-100 transition-colors">
              <i data-lucide="bed-double" class="w-3.5 h-3.5"></i>
              Rawat Inap
            </a>`
          : pet.status === 'Boleh Pulang'
          ? `<a href="patient_intake.html?id=${pet.id || ''}" class="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 border border-emerald-200 bg-emerald-50 text-xs font-semibold rounded-lg text-emerald-700 hover:bg-emerald-100 transition-colors">
              <i data-lucide="check-circle" class="w-3.5 h-3.5"></i>
              Boleh Pulang
            </a>`
          : `<a href="patient_intake.html?id=${pet.id || ''}" class="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 border border-blue-200 bg-blue-50 text-xs font-semibold rounded-lg text-blue-700 hover:bg-blue-100 transition-colors">
              <i data-lucide="check-circle" class="w-3.5 h-3.5"></i>
              Terdaftar
            </a>`
        }
      </div>
    </div>
  `;
}

function hashCode(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash |= 0;
  }
  return hash;
}

function updateOwnerListPagination(totalFiltered: number, startIdx: number, endIdx: number, totalPages: number) {
  const showingText = document.getElementById('ownerListShowingText');
  if (showingText) {
    if (totalFiltered === 0) {
      showingText.textContent = '0 of 0';
    } else {
      showingText.textContent = `${(startIdx + 1)}-${endIdx} of ${totalFiltered}`;
    }
  }

  const paginationControls = document.getElementById('ownerListPaginationControls');
  if (paginationControls) {
    if (totalFiltered === 0) {
      paginationControls.innerHTML = '';
    } else {
      paginationControls.innerHTML = `
        <button
          ${currentPage === 1 ? 'disabled' : ''}
          onclick="changeOwnerPage(${currentPage - 1})"
          class="p-1 rounded hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white transition-colors text-text-muted">
          <i data-lucide="chevron-left" class="w-4 h-4"></i>
        </button>
        <button
          ${currentPage === totalPages ? 'disabled' : ''}
          onclick="changeOwnerPage(${currentPage + 1})"
          class="p-1 rounded hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white transition-colors text-text-muted">
          <i data-lucide="chevron-right" class="w-4 h-4"></i>
        </button>
      `;
    }
  }

  if ((window as any).lucide) (window as any).lucide.createIcons();
}

(window as any).changeOwnerPage = (page: number) => {
  currentPage = page;
  renderOwnerList();
};
