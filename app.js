// ===== Base de dados de produtos (simulada) =====
const products = {
  '7891000100103': { name: 'Leite Integral 1L', unit: 'UN', price: 4.50 },
  '7891000100110': { name: 'Açúcar Cristal 1kg', unit: 'UN', price: 3.20 },
  '7891000100127': { name: 'Arroz Branco 5kg', unit: 'UN', price: 18.90 },
  '7891000100134': { name: 'Feijão Preto 1kg', unit: 'UN', price: 7.80 },
  '7891000100141': { name: 'Óleo de Soja 900ml', unit: 'UN', price: 5.40 },
  '7891000100158': { name: 'Macarrão Espaguete 500g', unit: 'UN', price: 2.80 },
  '7891000100165': { name: 'Molho de Tomate 340g', unit: 'UN', price: 2.10 },
  '7891000100172': { name: 'Biscoito Cream Cracker', unit: 'UN', price: 3.60 },
  '7891000100189': { name: 'Café Torrado 500g', unit: 'UN', price: 12.50 },
  '7891000100196': { name: 'Refrigerante Cola 2L', unit: 'UN', price: 6.20 }
};

let saleItems = [];
let totalSale = 0;
let selectedPayment = '';

const byId = (id) => document.getElementById(id);

/* ==========================
   UX Helpers (Toast & Dialog)
   ========================== */
// Toast simples
function toast(message, type = 'info', title = '') {
  const container = byId('toastContainer');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.style.setProperty('--lifetime', '3.0s');
  el.innerHTML = `${title ? `<h4>${title}</h4>` : ''}<p>${message}</p>`;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3300);
}

// Diálogo genérico com Promise (confirmação / prompt)
function showDialog({ title = 'Confirmação', message = '', okText = 'OK', cancelText = 'Cancelar', input = null }) {
  return new Promise((resolve) => {
    const modal = byId('uxModal');
    const titleEl = byId('uxTitle');
    const msgEl   = byId('uxMessage');
    const extra   = byId('uxExtra');
    const btnOk   = byId('uxOK');
    const btnNo   = byId('uxCancel');

    titleEl.textContent = title;
    msgEl.textContent = message;
    extra.innerHTML = '';

    let inputEl = null;
    if (input) {
      inputEl = document.createElement('input');
      inputEl.className = 'ux-input';
      inputEl.type  = input.type  || 'text';
      if (input.step) inputEl.step = input.step;
      if (input.min)  inputEl.min  = input.min;
      inputEl.value = input.value ?? '';

      // Modo "inteiro": apenas dígitos (sem vírgula/ponto)
      if (input.mode === 'int') {
        inputEl.type = 'number';
        inputEl.step = '1';
        inputEl.min  = '1';
        inputEl.setAttribute('inputmode', 'numeric');
        inputEl.setAttribute('pattern', '\\d*');
        inputEl.addEventListener('input', () => {
          inputEl.value = inputEl.value.replace(/\D/g, ''); // remove tudo que não é dígito
        });
      }

      extra.appendChild(inputEl);
      inputEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') btnOk.click(); });
      setTimeout(() => inputEl.focus(), 50);
    }

    btnOk.textContent = okText;
    btnNo.textContent = cancelText;

    const close = () => modal.classList.remove('open');

    btnOk.onclick = () => {
      if (input && input.mode === 'int') {
        const n = parseInt(inputEl.value, 10);
        if (!Number.isInteger(n) || n < 1) {
          toast('Informe uma quantidade inteira válida (ex.: 1, 2, 3).', 'warn');
          inputEl.focus();
          return; // não fecha se inválido
        }
        close(); 
        return resolve(String(n)); // devolve "limpo"
      }
      close();
      resolve(input ? inputEl.value : true);
    };

    btnNo.onclick = () => { close(); resolve(null); };

    modal.classList.add('open');
    modal.onclick = (e) => { if (e.target === modal) { close(); resolve(null); } };
  });
}

const confirmDialog = (message, title='Confirmação', ok='Confirmar', cancel='Cancelar') =>
  showDialog({ title, message, okText: ok, cancelText: cancel });

const promptDialogInt = (message, def='1') =>
  showDialog({
    title: 'Quantidade',
    message,
    okText: 'OK',
    cancelText: 'Cancelar',
    input: { mode: 'int', value: def }
  });

/* ==========================
   Fluxo de venda/itens
   ========================== */
async function addProduct() {
  const barcode = byId('barcodeInput').value.trim();
  if (!barcode) { toast('Digite um código de barras.', 'warn'); return; }

  const product = products[barcode];
  if (!product) { toast('Produto não encontrado.', 'error'); return; }

  // Quantidade inteira
  const qtyStr = await promptDialogInt('Digite a quantidade:', '1');
  if (qtyStr === null) return; // cancelado

  const quantity = Math.max(1, parseInt(qtyStr, 10) || 1);

  const item = {
    id: Date.now(),
    barcode,
    name: product.name,
    unit: product.unit,
    quantity,
    price: product.price,
    total: product.price * quantity
  };

  saleItems.push(item);
  updateItemsTable();
  updateTotal();
  updateCustomerDisplay(item);

  byId('barcodeInput').value = '';
  byId('barcodeInput').focus();
  toast(`Adicionado: ${item.name} (x${quantity})`, 'success');
}

function updateItemsTable() {
  const tbody = byId('itemsBody');
  tbody.innerHTML = '';

  saleItems.forEach((item) => {
    const row = tbody.insertRow();
    row.innerHTML = `
      <td>${item.barcode}</td>
      <td>${item.name}</td>
      <td>${item.unit}</td>
      <td>${item.quantity.toFixed(0)}</td>
      <td>R$ ${item.price.toFixed(2)}</td>
      <td>R$ ${item.total.toFixed(2)}</td>
      <td><button class="delete-btn" onclick="removeItem(${item.id})">Remover</button></td>
    `;
  });
}

async function removeItem(itemId) {
  const ok = await confirmDialog('Deseja remover este item?', 'Remover item');
  if (!ok) return;

  saleItems = saleItems.filter(item => item.id !== itemId);
  updateItemsTable();
  updateTotal();
  updateCustomerDisplayAfterRemoval();
  toast('Item removido da venda.', 'info');
}

function updateTotal() {
  totalSale = saleItems.reduce((sum, item) => sum + item.total, 0);
  byId('totalVenda').textContent    = totalSale.toFixed(2).replace('.', ',');
  byId('customerTotal').textContent = totalSale.toFixed(2).replace('.', ',');
}

function updateCustomerDisplay(lastItem) {
  byId('customerLastItem').textContent = lastItem.name;
}

function updateCustomerDisplayAfterRemoval() {
  if (saleItems.length > 0) {
    const lastItem = saleItems[saleItems.length - 1];
    updateCustomerDisplay(lastItem);
  } else {
    byId('customerLastItem').textContent = 'Nenhum item';
  }
}

async function cancelLastItem() {
  if (saleItems.length === 0) { toast('Não há itens para cancelar.', 'warn'); return; }
  const ok = await confirmDialog('Deseja cancelar o último item adicionado?', 'Cancelar item');
  if (!ok) return;

  saleItems.pop();
  updateItemsTable();
  updateTotal();
  updateCustomerDisplayAfterRemoval();
  toast('Último item cancelado.', 'info');
}

async function cancelSale() {
  if (saleItems.length === 0) { toast('Não há venda para cancelar.', 'warn'); return; }
  const ok = await confirmDialog('Deseja cancelar toda a venda?', 'Cancelar venda');
  if (!ok) return;

  newSale();
  toast('Venda cancelada.', 'info');
}

function newSale() {
  saleItems = [];
  totalSale = 0;
  selectedPayment = '';
  updateItemsTable();
  updateTotal();
  byId('customerLastItem').textContent = 'Nenhum item';
  byId('barcodeInput').focus();
}

/* ==========================
   Busca por produtos
   ========================== */
function openSearchModal() {
  byId('searchModal').style.display = 'block';
  byId('searchInput').focus();
  showAllProducts();
}
function closeSearchModal() {
  byId('searchModal').style.display = 'none';
  byId('searchInput').value = '';
}
function showAllProducts() {
  const productList = byId('productList');
  productList.innerHTML = '';
  Object.entries(products).forEach(([barcode, product]) => {
    const div = document.createElement('div');
    div.className = 'product-item';
    div.innerHTML = `<strong>${product.name}</strong><br>
                     <small>Código: ${barcode} | Preço: R$ ${product.price.toFixed(2)}</small>`;
    div.onclick = () => selectProduct(barcode);
    productList.appendChild(div);
  });
}
function searchProducts() {
  const searchTerm = byId('searchInput').value.toLowerCase();
  const productList = byId('productList');
  productList.innerHTML = '';
  Object.entries(products).forEach(([barcode, product]) => {
    if (product.name.toLowerCase().includes(searchTerm)) {
      const div = document.createElement('div');
      div.className = 'product-item';
      div.innerHTML = `<strong>${product.name}</strong><br>
                       <small>Código: ${barcode} | Preço: R$ ${product.price.toFixed(2)}</small>`;
      div.onclick = () => selectProduct(barcode);
      productList.appendChild(div);
    }
  });
}
function selectProduct(barcode) {
  byId('barcodeInput').value = barcode;
  closeSearchModal();
  addProduct();
}

/* ==========================
   Pagamento
   ========================== */
function openPaymentModal() {
  if (saleItems.length === 0) { toast('Não há itens na venda.', 'warn'); return; }
  byId('paymentTotal').textContent = totalSale.toFixed(2).replace('.', ',');
  byId('paymentModal').style.display = 'block';
}
function closePaymentModal() {
  byId('paymentModal').style.display = 'none';
  selectedPayment = '';
  document.querySelectorAll('.payment-option').forEach(o => o.classList.remove('selected'));
}
function selectPayment(el, type) {
  selectedPayment = type;
  document.querySelectorAll('.payment-option').forEach(o => o.classList.remove('selected'));
  el.classList.add('selected');
}
function finalizeSale() {
  if (!selectedPayment) { toast('Selecione uma forma de pagamento.', 'warn'); return; }
  const paymentNames = { dinheiro: 'Dinheiro', cartao: 'Cartão', pix: 'PIX', cheque: 'Cheque' };
  toast(`Venda finalizada: R$ ${totalSale.toFixed(2)} — ${paymentNames[selectedPayment]}`, 'success', 'Sucesso');
  closePaymentModal();
  newSale();
}

/* ==========================
   Cadastro / Estoque
   ========================== */
function openRegisterModal() {
  byId('registerModal').style.display = 'block';
  byId('productBarcode').focus();
}
function closeRegisterModal() {
  byId('registerModal').style.display = 'none';
  byId('productForm').reset();
}
async function registerProduct() {
  const barcode = byId('productBarcode').value.trim();
  const name    = byId('productName').value.trim();
  const unit    = byId('productUnit').value;
  const price   = parseFloat(byId('productPrice').value);

  if (!barcode) { toast('Digite o código de barras.', 'warn'); return; }
  if (!name)    { toast('Digite o nome do produto.', 'warn'); return; }
  if (!unit)    { toast('Selecione a unidade.', 'warn'); return; }
  if (!price || price <= 0) { toast('Digite um preço válido.', 'warn'); return; }

  if (products[barcode]) {
    const ok = await confirmDialog('Já existe um produto com este código. Deseja substituir?', 'Sobrescrever produto');
    if (!ok) return;
  }

  products[barcode] = { name, unit, price };
  toast(`Produto cadastrado: ${name} — R$ ${price.toFixed(2)}`, 'success');
  closeRegisterModal();
}

function openStockModal() {
  byId('stockModal').style.display = 'block';
  updateStockTable();
  byId('stockSearchInput').focus();
}
function closeStockModal() {
  byId('stockModal').style.display = 'none';
  byId('stockSearchInput').value = '';
}
function updateStockTable() {
  const tbody = byId('stockTableBody');
  tbody.innerHTML = '';
  Object.entries(products).forEach(([barcode, product]) => {
    const row = tbody.insertRow();
    row.innerHTML = `
      <td>${barcode}</td>
      <td>${product.name}</td>
      <td>${product.unit}</td>
      <td>R$ ${product.price.toFixed(2)}</td>
      <td>
        <button class="edit-btn" onclick="editProduct('${barcode}')">Editar</button>
        <button class="delete-btn" onclick="deleteProduct('${barcode}')">Excluir</button>
      </td>
    `;
  });
}
function filterStock() {
  const searchTerm = byId('stockSearchInput').value.toLowerCase();
  const tbody = byId('stockTableBody');
  tbody.innerHTML = '';
  Object.entries(products).forEach(([barcode, product]) => {
    if (product.name.toLowerCase().includes(searchTerm) || barcode.includes(searchTerm)) {
      const row = tbody.insertRow();
      row.innerHTML = `
        <td>${barcode}</td>
        <td>${product.name}</td>
        <td>${product.unit}</td>
        <td>R$ ${product.price.toFixed(2)}</td>
        <td>
          <button class="edit-btn" onclick="editProduct('${barcode}')">Editar</button>
          <button class="delete-btn" onclick="deleteProduct('${barcode}')">Excluir</button>
        </td>
      `;
    }
  });
}
function editProduct(barcode) {
  const product = products[barcode];
  byId('productBarcode').value = barcode;
  byId('productName').value = product.name;
  byId('productUnit').value = product.unit;
  byId('productPrice').value = product.price;
  closeStockModal();
  openRegisterModal();
}
async function deleteProduct(barcode) {
  const product = products[barcode];
  const ok = await confirmDialog(`Deseja excluir o produto "${product.name}"?\nEssa ação não pode ser desfeita.`, 'Excluir produto');
  if (!ok) return;

  delete products[barcode];
  updateStockTable();
  toast('Produto excluído com sucesso.', 'info');
}

/* ==========================
   Fechar modais clicando fora + init
   ========================== */
window.onclick = function(evt) {
  const searchModal   = byId('searchModal');
  const paymentModal  = byId('paymentModal');
  const registerModal = byId('registerModal');
  const stockModal    = byId('stockModal');

  if (evt.target === searchModal)   closeSearchModal();
  if (evt.target === paymentModal)  closePaymentModal();
  if (evt.target === registerModal) closeRegisterModal();
  if (evt.target === stockModal)    closeStockModal();
};

document.addEventListener('DOMContentLoaded', () => {
  byId('barcodeInput').focus();

  const searchInput = byId('searchInput');
  if (searchInput) {
    searchInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        const firstProduct = document.querySelector('.product-item');
        if (firstProduct) firstProduct.click();
      }
    });
  }

  byId('barcodeInput').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') addProduct();
  });
});