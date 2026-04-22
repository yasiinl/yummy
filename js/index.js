// ============================================================
//  DOM REFS
// ============================================================
const loadingScreen     = document.getElementById('loading-screen');
const innerLoader       = document.getElementById('inner-loading-screen');
const heroEl            = document.getElementById('hero');
const pageHeaderEl      = document.getElementById('page-header');
const sectionTitleEl    = document.getElementById('section-title');
const searchContainer   = document.getElementById('search-container');
const rowData           = document.getElementById('row-data');
const hamburgerBtn      = document.getElementById('hamburger-btn');
const mobileDrawer      = document.getElementById('mobile-drawer');

const BASE_URL = 'https://www.themealdb.com/api/json/v1/1';

// ============================================================
//  INIT
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
    // Handle hash routing on load
    const { view, param } = parseHash();
    navigate(view || 'home', param, false);

    // Fade out the full-page loader once fonts + layout settle
    window.addEventListener('load', () => {
        setTimeout(() => {
            loadingScreen.classList.add('fade-out');
            setTimeout(() => loadingScreen.style.display = 'none', 520);
            document.body.classList.remove('no-scroll');
        }, 400);
    });
});

// Also fade out in case 'load' already fired
if (document.readyState === 'complete') {
    setTimeout(() => {
        loadingScreen.classList.add('fade-out');
        setTimeout(() => loadingScreen.style.display = 'none', 520);
        document.body.classList.remove('no-scroll');
    }, 400);
}

// ============================================================
//  ROUTER  (History API)
// ============================================================
function parseHash() {
    const raw = window.location.hash.slice(1);  // remove leading #
    if (!raw) return {};
    const eqIdx = raw.indexOf('=');
    if (eqIdx === -1) return { view: raw };
    return { view: raw.slice(0, eqIdx), param: decodeURIComponent(raw.slice(eqIdx + 1)) };
}

window.addEventListener('popstate', () => {
    const { view, param } = parseHash();
    navigate(view || 'home', param, false);
});

function navigate(view, param, pushState = true) {
    if (pushState) {
        const hash = param ? `#${view}=${encodeURIComponent(param)}` : `#${view}`;
        history.pushState({ view, param }, '', hash);
    }

    // Sync active nav item
    document.querySelectorAll('.desktop-nav li, .mobile-drawer li').forEach(li => {
        li.classList.toggle('active', li.dataset.action === view);
    });

    // Close mobile drawer
    mobileDrawer.classList.remove('open');
    hamburgerBtn.classList.remove('open');

    // Scroll to top of page
    window.scrollTo({ top: 0, behavior: 'smooth' });

    switch (view) {
        case 'home':          loadHome();                    break;
        case 'search':        showSearch();                  break;
        case 'categories':    loadCategories();              break;
        case 'area':          loadAreas();                   break;
        case 'ingredients':   loadIngredients();             break;
        case 'contact':       showContact();                 break;
        case 'categoryMeals': loadCategoryMeals(param);     break;
        case 'areaMeals':     loadAreaMeals(param);          break;
        case 'ingredientMeals': loadIngredientMeals(param); break;
        case 'mealDetail':    loadMealDetail(param);         break;
        default:              loadHome();
    }
}

// ============================================================
//  NAVIGATION CLICK HANDLERS
// ============================================================
// Desktop nav + mobile drawer + hero CTA + contact btn
document.querySelectorAll(
    '.desktop-nav li, .mobile-drawer li, [data-action]'
).forEach(el => {
    el.addEventListener('click', e => {
        const action = e.currentTarget.dataset.action;
        if (action) navigate(action);
    });
});

// Hamburger
hamburgerBtn.addEventListener('click', () => {
    hamburgerBtn.classList.toggle('open');
    mobileDrawer.classList.toggle('open');
});

// Logo click → home
document.querySelector('.logo').addEventListener('click', () => navigate('home'));

// ============================================================
//  HERO INTERACTIVE ELEMENTS
// ============================================================
const heroSearchInput = document.getElementById('hero-search-input');
let heroSearchTimer;
if (heroSearchInput) {
    heroSearchInput.addEventListener('input', e => {
        clearTimeout(heroSearchTimer);
        const term = e.target.value.trim();
        heroSearchTimer = setTimeout(() => {
            if (term) {
                setHeader(`Results for "${term}"`, true);
                searchByName(term);
                // Scroll down to results smoothly
                document.getElementById('page-header').scrollIntoView({ behavior: 'smooth' });
            } else {
                loadHome(); // Reset if cleared
            }
        }, 400);
    });
}

const btnSurprise = document.getElementById('btn-surprise');
if (btnSurprise) {
    btnSurprise.addEventListener('click', async () => {
        showLoader();
        try {
            const data = await apiFetch(`${BASE_URL}/random.php`);
            if (data && data.meals && data.meals[0]) {
                navigate('mealDetail', data.meals[0].idMeal);
            }
        } catch (e) {
            console.error(e);
        }
        hideLoader();
    });
}

document.querySelectorAll('.quick-filter').forEach(btn => {
    btn.addEventListener('click', e => {
        const cat = e.currentTarget.dataset.cat;
        if (cat) {
            navigate('categoryMeals', cat);
            document.getElementById('page-header').scrollIntoView({ behavior: 'smooth' });
        }
    });
});

// ============================================================
//  LOADER HELPERS
// ============================================================
function showLoader() {
    innerLoader.classList.add('active');
}
function hideLoader() {
    innerLoader.classList.remove('active');
}

// ============================================================
//  PAGE STATE HELPERS
// ============================================================
function setHeader(title, showHero = false) {
    sectionTitleEl.textContent = title;
    heroEl.style.display = showHero ? 'flex' : 'none';
    pageHeaderEl.classList.toggle('hidden', showHero); // hide title bar on hero pages
    if (!showHero) pageHeaderEl.classList.remove('hidden');
}

function clearContent() {
    searchContainer.innerHTML = '';
    rowData.innerHTML = '';
}

// ============================================================
//  RENDER HELPERS
// ============================================================
function h(str) {
    // Minimal HTML escape to avoid XSS in card titles
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function cardDelay(index) {
    return `animation-delay: ${Math.min(index * 0.04, 0.6)}s`;
}

function renderMeals(arr) {
    if (!arr || arr.length === 0) {
        rowData.innerHTML = `
        <div class="empty-state">
            <i class="fa-regular fa-face-frown"></i>
            <p>No recipes found.</p>
        </div>`;
        return;
    }
    rowData.innerHTML = arr.map((meal, i) => `
        <div class="meal-card" style="${cardDelay(i)}" onclick="navigate('mealDetail','${meal.idMeal}')">
            <div class="card-thumb">
                <img src="${meal.strMealThumb}" alt="${h(meal.strMeal)}" loading="lazy">
            </div>
            <div class="card-body">
                <p class="card-label">${h(meal.strArea || 'Gourmet')}</p>
                <h3 class="card-title">${h(meal.strMeal)}</h3>
            </div>
        </div>`
    ).join('');
}

function renderCategories(arr) {
    rowData.innerHTML = arr.map((c, i) => `
        <div class="meal-card" style="${cardDelay(i)}" onclick="navigate('categoryMeals','${h(c.strCategory)}')">
            <div class="card-thumb pad">
                <img src="${c.strCategoryThumb}" alt="${h(c.strCategory)}" loading="lazy">
            </div>
            <div class="card-body">
                <h3 class="card-title">${h(c.strCategory)}</h3>
                <p style="font-size:0.85rem;color:var(--clr-muted);margin-top:0.4rem;line-height:1.4">
                    ${h(c.strCategoryDescription).split(' ').slice(0, 18).join(' ')}…
                </p>
            </div>
        </div>`
    ).join('');
}

function renderAreas(arr) {
    rowData.innerHTML = arr.map((a, i) => `
        <div class="icon-card" style="${cardDelay(i)}" onclick="navigate('areaMeals','${h(a.strArea)}')">
            <i class="fa-solid fa-earth-americas"></i>
            <h3>${h(a.strArea)}</h3>
        </div>`
    ).join('');
}

function renderIngredients(arr) {
    rowData.innerHTML = arr.map((ing, i) => `
        <div class="icon-card" style="${cardDelay(i)}" onclick="navigate('ingredientMeals','${h(ing.strIngredient)}')">
            <i class="fa-solid fa-leaf"></i>
            <h3>${h(ing.strIngredient)}</h3>
        </div>`
    ).join('');
}

function renderMealDetail(meal) {
    let ingredientsHTML = '';
    for (let i = 1; i <= 20; i++) {
        const name    = meal[`strIngredient${i}`];
        const measure = meal[`strMeasure${i}`];
        if (name && name.trim()) {
            ingredientsHTML += `
            <div class="ingredient-chip">
                <div class="measure">${h(measure)}</div>
                <div class="name">${h(name)}</div>
            </div>`;
        }
    }

    rowData.innerHTML = `
    <div class="detail-view">
        <div class="detail-img">
            <img src="${meal.strMealThumb}" alt="${h(meal.strMeal)}">
        </div>
        <div class="detail-info">
            <h2>${h(meal.strMeal)}</h2>
            <div class="detail-meta">
                <span><i class="fa-solid fa-earth-americas"></i> ${h(meal.strArea)}</span>
                <span><i class="fa-solid fa-tag"></i> ${h(meal.strCategory)}</span>
            </div>

            <p class="detail-section-title">Instructions</p>
            <p class="instructions-text">${h(meal.strInstructions)}</p>

            <p class="detail-section-title">Ingredients</p>
            <div class="ingredients-list">${ingredientsHTML}</div>

            <div class="action-btns">
                ${meal.strSource  ? `<a href="${meal.strSource}"  target="_blank" class="action-btn dark"><i class="fa-solid fa-book-open"></i> Source</a>` : ''}
                ${meal.strYoutube ? `<a href="${meal.strYoutube}" target="_blank" class="action-btn red"><i class="fa-brands fa-youtube"></i> YouTube</a>` : ''}
            </div>
        </div>
    </div>`;
}

// ============================================================
//  API CALLS
// ============================================================
async function apiFetch(url) {
    const res = await fetch(url);
    return res.json();
}

async function loadHome() {
    setHeader('Latest Recipes', true);
    clearContent();
    showLoader();
    try {
        const data = await apiFetch(`${BASE_URL}/search.php?s=`);
        renderMeals(data.meals);
    } catch { renderMeals(null); }
    hideLoader();
}

async function loadCategories() {
    setHeader('Categories');
    clearContent();
    showLoader();
    try {
        const data = await apiFetch(`${BASE_URL}/categories.php`);
        renderCategories(data.categories);
    } catch { renderMeals(null); }
    hideLoader();
}

async function loadAreas() {
    setHeader('World Cuisine');
    clearContent();
    showLoader();
    try {
        const data = await apiFetch(`${BASE_URL}/list.php?a=list`);
        renderAreas(data.meals);
    } catch { renderMeals(null); }
    hideLoader();
}

async function loadIngredients() {
    setHeader('Ingredients');
    clearContent();
    showLoader();
    try {
        const data = await apiFetch(`${BASE_URL}/list.php?i=list`);
        renderIngredients(data.meals.slice(0, 24));
    } catch { renderMeals(null); }
    hideLoader();
}

async function loadCategoryMeals(cat) {
    setHeader(`${cat} Recipes`);
    clearContent();
    showLoader();
    try {
        const data = await apiFetch(`${BASE_URL}/filter.php?c=${encodeURIComponent(cat)}`);
        renderMeals(data.meals);
    } catch { renderMeals(null); }
    hideLoader();
}

async function loadAreaMeals(area) {
    setHeader(`${area} Cuisine`);
    clearContent();
    showLoader();
    try {
        const data = await apiFetch(`${BASE_URL}/filter.php?a=${encodeURIComponent(area)}`);
        renderMeals(data.meals);
    } catch { renderMeals(null); }
    hideLoader();
}

async function loadIngredientMeals(ing) {
    setHeader(`Recipes with ${ing}`);
    clearContent();
    showLoader();
    try {
        const data = await apiFetch(`${BASE_URL}/filter.php?i=${encodeURIComponent(ing)}`);
        renderMeals(data.meals);
    } catch { renderMeals(null); }
    hideLoader();
}

async function loadMealDetail(id) {
    setHeader('Recipe Detail');
    clearContent();
    showLoader();
    try {
        const data = await apiFetch(`${BASE_URL}/lookup.php?i=${id}`);
        renderMealDetail(data.meals[0]);
    } catch { renderMeals(null); }
    hideLoader();
}

// ============================================================
//  SEARCH
// ============================================================
let searchTimer;

function showSearch() {
    setHeader('Search');
    clearContent();
    searchContainer.innerHTML = `
    <div class="search-row">
        <input id="q-name"   class="search-input" type="text"   placeholder="Search by name…">
        <input id="q-letter" class="search-input" type="text" maxlength="1" placeholder="Search by first letter…">
    </div>`;

    document.getElementById('q-name').addEventListener('input', e => {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => searchByName(e.target.value.trim()), 350);
    });
    document.getElementById('q-letter').addEventListener('input', e => {
        clearTimeout(searchTimer);
        const val = e.target.value.trim();
        if (val) searchTimer = setTimeout(() => searchByLetter(val), 350);
        else rowData.innerHTML = '';
    });
}

async function searchByName(term) {
    rowData.innerHTML = '';
    showLoader();
    try {
        const data = await apiFetch(`${BASE_URL}/search.php?s=${encodeURIComponent(term)}`);
        renderMeals(data.meals);
    } catch { renderMeals(null); }
    hideLoader();
}

async function searchByLetter(letter) {
    rowData.innerHTML = '';
    showLoader();
    try {
        const data = await apiFetch(`${BASE_URL}/search.php?f=${encodeURIComponent(letter)}`);
        renderMeals(data.meals);
    } catch { renderMeals(null); }
    hideLoader();
}

// ============================================================
//  CONTACT FORM
// ============================================================
function showContact() {
    setHeader('Contact Us');
    clearContent();
    rowData.innerHTML = `
    <div class="contact-wrap">
        <div class="contact-grid">
            ${field('nameInput',       'text',     'Full Name')}
            ${field('emailInput',      'email',    'Email Address')}
            ${field('phoneInput',      'text',     'Phone Number')}
            ${field('ageInput',        'number',   'Age')}
            ${field('passwordInput',   'password', 'Password')}
            ${field('repasswordInput', 'password', 'Confirm Password')}
            <button id="submitBtn" class="contact-submit" disabled>Send Message</button>
        </div>
    </div>`;

    initContactValidation();
}

function field(id, type, label) {
    return `
    <div class="field">
        <input id="${id}" class="field-input" type="${type}" placeholder="${label}">
        <span id="${id}-err" class="field-error"><i class="fa-solid fa-circle-exclamation"></i> <span></span></span>
    </div>`;
}

function initContactValidation() {
    const submitBtn = document.getElementById('submitBtn');

    const rules = {
        nameInput:       { msg: 'Only letters and spaces allowed',                   test: v => /^[a-zA-Z ]{2,}$/.test(v) },
        emailInput:      { msg: 'Enter a valid email address',                        test: v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) },
        phoneInput:      { msg: 'Enter a valid phone number',                         test: v => /^[\+]?[(]?[0-9]{3}[)]?[-\s\.]?[0-9]{3}[-\s\.]?[0-9]{4,6}$/.test(v) },
        ageInput:        { msg: 'Enter a valid age (1–120)',                           test: v => /^(1[0-1][0-9]|[1-9][0-9]?|120)$/.test(v) },
        passwordInput:   { msg: 'Min 8 chars, at least one letter and one number',   test: v => /^(?=.*[a-zA-Z])(?=.*\d).{8,}$/.test(v) },
        repasswordInput: { msg: 'Passwords do not match',                             test: v => v !== '' && v === document.getElementById('passwordInput').value },
    };

    const touched = {};

    Object.keys(rules).forEach(id => {
        const el = document.getElementById(id);
        el.addEventListener('focus', () => { touched[id] = true; });
        el.addEventListener('input', () => validate(id));
    });

    function validate(id) {
        if (!touched[id]) return;
        const el  = document.getElementById(id);
        const err = document.getElementById(`${id}-err`);
        const ok  = rules[id].test(el.value);

        el.classList.toggle('is-invalid', !ok);
        el.classList.toggle('is-valid', ok);
        err.classList.toggle('show', !ok);
        if (!ok) err.querySelector('span').textContent = rules[id].msg;

        // Re-check confirm password if password changes
        if (id === 'passwordInput' && touched['repasswordInput']) validate('repasswordInput');

        // Enable submit only if ALL fields pass
        submitBtn.disabled = !Object.keys(rules).every(k => rules[k].test(document.getElementById(k).value));
    }
}