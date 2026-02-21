const warehouses = [
  { id: 'WH-101', name: 'Central Distribution Warehouse' },
  { id: 'WH-205', name: 'North Campus Warehouse' },
  { id: 'WH-309', name: 'South Campus Warehouse' }
];

const products = [
  { sku: 'SKU-1001', name: 'Hygiene Kit' },
  { sku: 'SKU-2015', name: 'Bedding Set' },
  { sku: 'SKU-3330', name: 'Medical Gloves (Box)' },
  { sku: 'SKU-4711', name: 'Uniform Shirt' }
];

const locationsByWarehouse = {
  'WH-101': ['A-01-01', 'A-01-02', 'B-04-03', 'C-02-01'],
  'WH-205': ['N-01-07', 'N-03-02', 'N-05-04'],
  'WH-309': ['S-01-01', 'S-02-03', 'S-04-06']
};

const statusLabels = {
  submitted: 'Submitted',
  approved: 'Approved',
  rejected: 'Rejected',
  picked: 'Picked',
  shipped: 'Shipped',
  received: 'Received',
  complete: 'Complete'
};

const state = { requests: [], draftItems: [] };

const requestForm = document.querySelector('#request-form');
const requestingWarehouseEl = document.querySelector('#requesting-warehouse');
const fulfillingWarehouseEl = document.querySelector('#fulfilling-warehouse');
const productSelectEl = document.querySelector('#product-select');
const productQtyEl = document.querySelector('#product-qty');
const addLineItemBtn = document.querySelector('#add-line-item');
const requestItemsBody = document.querySelector('#request-items-body');
const requestsContainer = document.querySelector('#requests-container');
const requestTemplate = document.querySelector('#request-template');

init();

function init() {
  for (const warehouse of warehouses) {
    requestingWarehouseEl.add(new Option(warehouse.name, warehouse.id));
    fulfillingWarehouseEl.add(new Option(warehouse.name, warehouse.id));
  }

  for (const product of products) {
    productSelectEl.add(new Option(`${product.name} (${product.sku})`, product.sku));
  }

  addLineItemBtn.addEventListener('click', addDraftItem);
  requestForm.addEventListener('submit', submitRequest);

  renderDraftItems();
  renderRequests();
}

function addDraftItem() {
  const sku = productSelectEl.value;
  const quantity = Number(productQtyEl.value);
  if (!sku || !quantity || quantity < 1) return;

  const product = products.find((p) => p.sku === sku);
  state.draftItems.push({ sku, name: product.name, quantity });
  productSelectEl.value = '';
  productQtyEl.value = '1';
  renderDraftItems();
}

function renderDraftItems() {
  requestItemsBody.innerHTML = '';
  state.draftItems.forEach((item, index) => {
    const row = document.createElement('tr');
    row.innerHTML = `<td>${item.name} (${item.sku})</td><td>${item.quantity}</td><td><button data-remove="${index}" type="button">Remove</button></td>`;
    requestItemsBody.append(row);
  });

  requestItemsBody.querySelectorAll('[data-remove]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.draftItems.splice(Number(btn.dataset.remove), 1);
      renderDraftItems();
    });
  });
}

function submitRequest(event) {
  event.preventDefault();
  if (!state.draftItems.length) return;

  const request = {
    id: `TR-${String(state.requests.length + 1).padStart(4, '0')}`,
    requestingWarehouse: requestingWarehouseEl.value,
    fulfillingWarehouse: fulfillingWarehouseEl.value,
    requestedBy: document.querySelector('#requested-by').value,
    needBy: document.querySelector('#need-by').value,
    reason: document.querySelector('#reason').value,
    items: state.draftItems.map((item) => ({ ...item })),
    status: 'submitted',
    approvalNote: '',
    tracking: '',
    picks: {},
    receives: {}
  };

  if (request.requestingWarehouse === request.fulfillingWarehouse) {
    alert('Requesting and fulfilling warehouses must be different.');
    return;
  }

  state.requests.unshift(request);
  state.draftItems = [];
  requestForm.reset();
  renderDraftItems();
  renderRequests();
}

function renderRequests() {
  requestsContainer.innerHTML = '';
  state.requests.forEach((request) => {
    const node = requestTemplate.content.cloneNode(true);
    const card = node.querySelector('.request-card');

    node.querySelector('.request-id').textContent = request.id;
    node.querySelector('.route').textContent = `${labelForWarehouse(request.requestingWarehouse)} → ${labelForWarehouse(request.fulfillingWarehouse)}`;
    node.querySelector('.status-badge').textContent = statusLabels[request.status];
    node.querySelector('.meta').textContent = `Requested by ${request.requestedBy} · Need by ${request.needBy}`;
    node.querySelector('.reason').textContent = `Reason: ${request.reason}`;

    const itemsEl = node.querySelector('.items');
    request.items.forEach((item) => {
      const li = document.createElement('li');
      li.textContent = `${item.name} (${item.sku}) x ${item.quantity}`;
      itemsEl.append(li);
    });

    renderApprovalSection(node, request);
    renderPickingSection(node, request);
    renderShippingSection(node, request);
    renderReceivingSection(node, request);
    renderCompleteSection(node, request);

    const noteEl = node.querySelector('.decision-note');
    if (request.approvalNote) {
      noteEl.textContent = `Decision note: ${request.approvalNote}`;
    }

    card.dataset.id = request.id;
    requestsContainer.append(node);
  });
}

function renderApprovalSection(node, request) {
  const section = node.querySelector('.approval-block');
  if (request.status !== 'submitted') return;
  section.classList.remove('hidden');

  const noteEl = section.querySelector('.approval-note');
  section.querySelector('.approve').addEventListener('click', () => {
    request.status = 'approved';
    request.approvalNote = noteEl.value || 'Approved';
    renderRequests();
  });

  section.querySelector('.reject').addEventListener('click', () => {
    request.status = 'rejected';
    request.approvalNote = noteEl.value || 'Rejected';
    renderRequests();
  });
}

function renderPickingSection(node, request) {
  const section = node.querySelector('.picking-block');
  if (request.status !== 'approved') return;
  section.classList.remove('hidden');

  const lines = section.querySelector('.pick-lines');
  request.items.forEach((item) => {
    const wrapper = document.createElement('div');
    wrapper.className = 'pick-row';
    wrapper.innerHTML = `<strong>${item.name}</strong><span>Qty ${item.quantity}</span>`;

    const select = document.createElement('select');
    select.innerHTML = '<option value="">Source location</option>';
    for (const loc of locationsByWarehouse[request.fulfillingWarehouse] || []) {
      const option = new Option(loc, loc);
      if (request.picks[item.sku] === loc) option.selected = true;
      select.add(option);
    }
    wrapper.append(select);
    lines.append(wrapper);

    select.addEventListener('change', () => {
      request.picks[item.sku] = select.value;
    });
  });

  section.querySelector('.save-picks').addEventListener('click', () => {
    const allAssigned = request.items.every((i) => request.picks[i.sku]);
    if (!allAssigned) {
      alert('Select a source location for each picked item.');
      return;
    }
    request.status = 'picked';
    renderRequests();
  });
}

function renderShippingSection(node, request) {
  const section = node.querySelector('.shipping-block');
  if (request.status !== 'picked') return;
  section.classList.remove('hidden');

  const trackingEl = section.querySelector('.tracking');
  trackingEl.value = request.tracking;
  section.querySelector('.ship').addEventListener('click', () => {
    request.tracking = trackingEl.value || 'N/A';
    request.status = 'shipped';
    renderRequests();
  });
}

function renderReceivingSection(node, request) {
  const section = node.querySelector('.receiving-block');
  if (request.status !== 'shipped') return;
  section.classList.remove('hidden');

  const lines = section.querySelector('.receive-lines');
  request.items.forEach((item) => {
    const wrapper = document.createElement('div');
    wrapper.className = 'receive-row';
    wrapper.innerHTML = `<strong>${item.name}</strong><span>Qty ${item.quantity}</span>`;

    const select = document.createElement('select');
    select.innerHTML = '<option value="">Destination location</option>';
    for (const loc of locationsByWarehouse[request.requestingWarehouse] || []) {
      const option = new Option(loc, loc);
      if (request.receives[item.sku] === loc) option.selected = true;
      select.add(option);
    }
    wrapper.append(select);
    lines.append(wrapper);

    select.addEventListener('change', () => {
      request.receives[item.sku] = select.value;
    });
  });

  section.querySelector('.receive').addEventListener('click', () => {
    const allAssigned = request.items.every((i) => request.receives[i.sku]);
    if (!allAssigned) {
      alert('Select a destination location for each received item.');
      return;
    }
    request.status = 'received';
    renderRequests();
  });
}

function renderCompleteSection(node, request) {
  const section = node.querySelector('.complete-block');
  if (request.status !== 'received') return;
  section.classList.remove('hidden');

  section.querySelector('.complete').addEventListener('click', () => {
    request.status = 'complete';
    renderRequests();
  });
}

function labelForWarehouse(id) {
  return warehouses.find((w) => w.id === id)?.name || id;
}
