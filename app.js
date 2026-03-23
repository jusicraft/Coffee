(function() {
    'use strict';

    const API_URL = '[crm.skch.cz](https://crm.skch.cz/ajax0/procedure.php)';
    const STORAGE_KEY = 'coffeeApp_lastUser';
    const COOKIE_NAME = 'coffeeApp_user';
    const COOKIE_DAYS = 30;

    const DRINK_ICONS = {
        'Mléko': '🥛',
        'Espresso': '☕',
        'Coffe': '☕',
        'Long': '🍵',
        'Doppio+': '☕',
        'default': '🍺'
    };

    let userSelect, drinksList, submitBtn, statusEl;

    let users = [];
    let drinks = [];
    let drinkValues = {};

    function setCookie(name, value, days) {
        const expires = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toUTCString();
        document.cookie = `${name}=${encodeURIComponent(value)}; expires=${expires}; path=/; SameSite=Lax`;
    }

    function getCookie(name) {
        const match = document.cookie.match(new RegExp('(^| )' + name + '=([^;]+)'));
        return match ? decodeURIComponent(match[2]) : null;
    }

    function saveLastUser(userId) {
        try {
            localStorage.setItem(STORAGE_KEY, userId);
        } catch (e) {
            console.warn('localStorage není dostupné:', e);
        }

        try {
            sessionStorage.setItem(STORAGE_KEY, userId);
        } catch (e) {
            console.warn('sessionStorage není dostupné:', e);
        }

        setCookie(COOKIE_NAME, userId, COOKIE_DAYS);
    }

    function getLastUser() {
        let userId = null;

        try {
            userId = sessionStorage.getItem(STORAGE_KEY);
        } catch (e) {}

        if (!userId) {
            try {
                userId = localStorage.getItem(STORAGE_KEY);
            } catch (e) {}
        }

        if (!userId) {
            userId = getCookie(COOKIE_NAME);
        }

        return userId;
    }

    function showStatus(message, type) {
        statusEl.textContent = message;
        statusEl.className = `status ${type}`;
        statusEl.classList.remove('hidden');

        setTimeout(() => {
            statusEl.classList.add('hidden');
        }, 3000);
    }

    function getDrinkIcon(drinkName) {
        return DRINK_ICONS[drinkName] || DRINK_ICONS.default;
    }

    function updateSubmitButton() {
        const hasUser = userSelect.value !== '';
        const hasDrinks = Object.values(drinkValues).some(v => v > 0);
        submitBtn.disabled = !hasUser || !hasDrinks;
    }

    async function apiCall(cmd, data = {}) {
        const params = new URLSearchParams({ cmd, ...data });
        
        try {
            const response = await fetch(`${API_URL}?${params}`);
            if (!response.ok) {
                throw new Error(`HTTP error: ${response.status}`);
            }
            return await response.json();
        } catch (error) {
            console.error('API chyba:', error);
            throw error;
        }
    }

    async function loadUsers() {
        try {
            const data = await apiCall('getUsers');
            if (data && data.users) {
                users = data.users;
                renderUsers();
            }
        } catch (error) {
            showStatus('Nepodařilo se načíst uživatele', 'error');
        }
    }

    async function loadDrinks() {
        try {
            const data = await apiCall('getDrinks');
            if (data && data.drinks) {
                drinks = data.drinks;
                drinks.forEach(drink => {
                    drinkValues[drink.name] = 0;
                });
                renderDrinks();
            }
        } catch (error) {
            showStatus('Nepodařilo se načíst nápoje', 'error');
        }
    }

    async function submitDrinks() {
        const userId = userSelect.value;
        if (!userId) {
            showStatus('Vyber uživatele', 'error');
            return;
        }

        const drinksData = drinks.map(drink => ({
            type: drink.name,
            value: drinkValues[drink.name] || 0
        }));

        const payload = {
            user: userId,
            drinks: drinksData
        };

        const btnText = submitBtn.querySelector('.btn-text');
        const btnLoader = submitBtn.querySelector('.btn-loader');
        btnText.textContent = 'Odesílám...';
        btnLoader.classList.remove('hidden');
        submitBtn.disabled = true;

        try {
            const response = await fetch(`${API_URL}?cmd=addDrink`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                throw new Error(`HTTP error: ${response.status}`);
            }

            const result = await response.json();

            Object.keys(drinkValues).forEach(key => {
                drinkValues[key] = 0;
            });
            renderDrinks();

            showStatus('✓ Úspěšně odesláno!', 'success');

        } catch (error) {
            console.error('Chyba při odesílání:', error);
            showStatus('Nepodařilo se odeslat data', 'error');
        } finally {
            btnText.textContent = 'Odeslat';
            btnLoader.classList.add('hidden');
            updateSubmitButton();
        }
    }

    function renderUsers() {
        userSelect.innerHTML = '<option value="">Vyber uživatele</option>';
        
        users.forEach(user => {
            const option = document.createElement('option');
            option.value = user.id;
            option.textContent = user.name;
            userSelect.appendChild(option);
        });

        const lastUser = getLastUser();
        if (lastUser && users.some(u => u.id === lastUser)) {
            userSelect.value = lastUser;
        }

        updateSubmitButton();
    }

    function renderDrinks() {
        drinksList.innerHTML = '';

        drinks.forEach(drink => {
            const item = document.createElement('div');
            item.className = 'drink-item';
            
            const value = drinkValues[drink.name] || 0;
            
            item.innerHTML = `
                <div class="drink-info">
                    <span class="drink-icon">${getDrinkIcon(drink.name)}</span>
                    <span class="drink-name">${drink.name}</span>
                </div>
                <div class="drink-counter">
                    <button class="counter-btn minus" data-drink="${drink.name}" ${value === 0 ? 'disabled' : ''}>−</button>
                    <span class="counter-value">${value}</span>
                    <button class="counter-btn plus" data-drink="${drink.name}">+</button>
                </div>
            `;

            drinksList.appendChild(item);
        });

        drinksList.querySelectorAll('.counter-btn').forEach(btn => {
            btn.addEventListener('click', handleCounterClick);
        });
    }

    function handleCounterClick(e) {
        const btn = e.currentTarget;
        const drinkName = btn.dataset.drink;
        const isPlus = btn.classList.contains('plus');

        if (isPlus) {
            drinkValues[drinkName] = (drinkValues[drinkName] || 0) + 1;
        } else {
            drinkValues[drinkName] = Math.max(0, (drinkValues[drinkName] || 0) - 1);
        }

        const item = btn.closest('.drink-item');
        const valueEl = item.querySelector('.counter-value');
        const minusBtn = item.querySelector('.counter-btn.minus');
        
        valueEl.textContent = drinkValues[drinkName];
        minusBtn.disabled = drinkValues[drinkName] === 0;

        updateSubmitButton();
    }

    function handleUserChange() {
        const userId = userSelect.value;
        if (userId) {
            saveLastUser(userId);
        }
        updateSubmitButton();
    }

    function init() {
        userSelect = document.getElementById('user-select');
        drinksList = document.getElementById('drinks-list');
        submitBtn = document.getElementById('submit-btn');
        statusEl = document.getElementById('status');

        userSelect.addEventListener('change', handleUserChange);
        submitBtn.addEventListener('click', submitDrinks);

        drinksList.innerHTML = '<div class="loading">Načítám nápoje</div>';
        
        Promise.all([loadUsers(), loadDrinks()])
            .then(() => {
                updateSubmitButton();
            })
            .catch(error => {
                console.error('Chyba při inicializaci:', error);
            });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();
