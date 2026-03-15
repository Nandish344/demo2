class WeatherDashboard {
    constructor() {
        this.apiKey = 'c19d0c3b2479617a7aff124a8ee08b30'; // put your own key here
        this.currentLocation = 'Bengaluru';
        this.isCelsius = true;
        this.chart = null;

        this.init();
    }

    init() {
        this.bindEvents();
        this.loadNotesFromStorage();
        this.loadWeather(this.currentLocation);
    }

    bindEvents() {
        document.getElementById('searchBtn').addEventListener('click', () => {
            const location = document.getElementById('locationInput').value.trim();
            if (location) {
                this.currentLocation = location;
                this.loadWeather(location);
            }
        });

        document.getElementById('locationInput').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                document.getElementById('searchBtn').click();
            }
        });

        document.getElementById('celsiusBtn').addEventListener('click', () => this.switchToCelsius());
        document.getElementById('fahrenheitBtn').addEventListener('click', () => this.switchToFahrenheit());

        document.getElementById('plannerBtn').addEventListener('click', () => this.updateCropPlanner());
        document.getElementById('saveNoteBtn').addEventListener('click', () => this.saveNote());
        document.getElementById('waterSensitivity').addEventListener('change', () => {
            if (this.lastCurrent && this.lastForecast) {
                this.updateWaterAdvice(this.lastCurrent, this.lastForecast);
            }
        });

        setInterval(() => this.loadWeather(this.currentLocation), 30 * 60 * 1000);
    }

    async loadWeather(location) {
        this.showLoading();
        try {
            const [current, forecast] = await Promise.all([
                this.fetchCurrentWeather(location),
                this.fetchForecastWeather(location)
            ]);

            this.lastCurrent = current;
            this.lastForecast = forecast;

            this.updateCurrentWeather(current);
            this.updateSunInfo(current);
            this.updateHourlyForecast(forecast);
            this.updateWeeklyChart(forecast);
            this.updateFarmingTips(current, forecast);
            this.updateWaterAdvice(current, forecast);
            this.updateRiskSummary(current, forecast);
            this.updateCropPlanner(); // uses latest temp/humidity

            this.hideLoading();
        } catch (err) {
            console.error(err);
            this.showError('Failed to load weather data. Please check city, internet, or API key.');
        }
    }

    async fetchCurrentWeather(location) {
        const url = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(location)}&appid=${this.apiKey}&units=metric`;
        const res = await fetch(url);
        if (!res.ok) throw new Error('City not found');
        return res.json();
    }

    async fetchForecastWeather(location) {
        const url = `https://api.openweathermap.org/data/2.5/forecast?q=${encodeURIComponent(location)}&appid=${this.apiKey}&units=metric`;
        const res = await fetch(url);
        if (!res.ok) throw new Error('Forecast data unavailable');
        return res.json();
    }


    getLocalIconName(iconCode, desc) {
        const d = (desc || '').toLowerCase();

        if (d.includes('thunder')) return 'storm.png';
        if (d.includes('drizzle') || d.includes('shower')) return 'rain.png';
        if (d.includes('rain')) return 'rain.png';
        if (d.includes('snow')) return 'snow.png';
        if (d.includes('fog') || d.includes('mist') || d.includes('haze') || d.includes('smoke')) return 'fog.png';
        if (d.includes('clear')) return 'sunny.png';
        if (d.includes('cloud')) return 'cloudy.png';
        if (d.includes('wind')) return 'wind.png';

        if (iconCode) {
            if (iconCode.startsWith('01')) return 'sunny.png';
            if (iconCode.startsWith('02') || iconCode.startsWith('03') || iconCode.startsWith('04')) return 'cloudy.png';
            if (iconCode.startsWith('09') || iconCode.startsWith('10')) return 'rain.png';
            if (iconCode.startsWith('11')) return 'storm.png';
            if (iconCode.startsWith('13')) return 'snow.png';
            if (iconCode.startsWith('50')) return 'fog.png';
        }

        return 'cloudy.png';
    }


    updateCurrentWeather(data) {
        document.getElementById('currentCity').textContent = data.name;
        document.getElementById('currentDateTime').textContent = this.formatDateTime(new Date());

        document.getElementById('currentTemp').textContent = Math.round(data.main.temp);
        document.getElementById('currentDescription').textContent = data.weather[0].description;
        document.getElementById('humidity').textContent = data.main.humidity + '%';
        document.getElementById('windSpeed').textContent = Math.round(data.wind.speed * 3.6) + ' km/h';
        document.getElementById('pressure').textContent = data.main.pressure + ' hPa';
        document.getElementById('visibility').textContent = (data.visibility / 1000).toFixed(1) + ' km';

        const iconFile = this.getLocalIconName(data.weather[0].icon, data.weather[0].description);
        document.getElementById('currentWeatherIcon').src = iconFile;
    }


    updateSunInfo(current) {
        const sunrise = new Date(current.sys.sunrise * 1000);
        const sunset = new Date(current.sys.sunset * 1000);

        document.getElementById('sunriseTime').textContent = sunrise.toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit'
        });

        document.getElementById('sunsetTime').textContent = sunset.toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit'
        });

        const diffMs = sunset - sunrise;
        const hours = diffMs / (1000 * 60 * 60);
        const dayLength = hours.toFixed(1);
        document.getElementById('dayLength').textContent = `${dayLength} h`;

        const tag = document.getElementById('dayTypeTag');
        if (hours >= 12) {
            tag.textContent = 'Long day';
        } else if (hours <= 10) {
            tag.textContent = 'Short day';
        } else {
            tag.textContent = 'Medium day';
        }
    }


    updateHourlyForecast(forecast) {
        const container = document.getElementById('hourlyForecast');
        container.innerHTML = '';

        const next24 = forecast.list.slice(0, 8);

        next24.forEach(item => {
            const time = new Date(item.dt * 1000);
            const timeLabel = time.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
            const desc = item.weather[0].description;
            const iconFile = this.getLocalIconName(item.weather[0].icon, desc);
            const temp = this.celsiusToDisplay(item.main.temp);

            const div = document.createElement('div');
            div.className = 'hourly-item';
            div.innerHTML = `
                <div class="hourly-time">${timeLabel}</div>
                <img src="${iconFile}" alt="${desc}" class="hourly-icon">
                <div class="hourly-desc">${desc}</div>
                <div class="hourly-temp">${Math.round(temp)}°</div>
            `;
            container.appendChild(div);
        });
    }


    updateWeeklyChart(forecast) {
        const daily = this.aggregateDailyData(forecast.list);
        const ctx = document.getElementById('tempChart').getContext('2d');

        if (this.chart) this.chart.destroy();

        const unitLabel = this.isCelsius ? '°C' : '°F';
        const maxTemps = daily.maxTemps.map(t => Math.round(this.celsiusToDisplay(t)));
        const minTemps = daily.minTemps.map(t => Math.round(this.celsiusToDisplay(t)));

        this.chart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: daily.labels,
                datasets: [
                    {
                        label: `Max Temperature (${unitLabel})`,
                        data: maxTemps,
                        borderColor: '#e17055',
                        backgroundColor: 'rgba(225,112,85,0.2)',
                        tension: 0.4,
                        fill: true
                    },
                    {
                        label: `Min Temperature (${unitLabel})`,
                        data: minTemps,
                        borderColor: '#74b9ff',
                        backgroundColor: 'rgba(116,185,255,0.2)',
                        tension: 0.4,
                        fill: false
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { position: 'top' }
                }
            }
        });
    }

    aggregateDailyData(list) {
        const map = {};

        list.forEach(item => {
            const d = new Date(item.dt * 1000);
            const label = d.toLocaleDateString('en-IN', {
                weekday: 'short',
                month: 'short',
                day: 'numeric'
            });

            if (!map[label]) {
                map[label] = { max: -Infinity, min: Infinity };
            }

            const tMax = item.main.temp_max ?? item.main.temp;
            const tMin = item.main.temp_min ?? item.main.temp;

            map[label].max = Math.max(map[label].max, tMax);
            map[label].min = Math.min(map[label].min, tMin);
        });

        const labels = Object.keys(map).slice(0, 7);
        const maxTemps = labels.map(l => map[l].max);
        const minTemps = labels.map(l => map[l].min);

        return { labels, maxTemps, minTemps };
    }


    updateWaterAdvice(current, forecast) {
        const select = document.getElementById('waterSensitivity');
        const sens = select.value; // low / medium / high

        const humidity = current.main.humidity;
        const temp = current.main.temp;
        const willRainSoon = forecast.list.slice(0, 8).some(i =>
            i.weather[0].main.toLowerCase().includes('rain')
        );

        let mainText = '';
        let detailText = '';

        if (willRainSoon) {
            mainText = 'Rain expected soon – reduce irrigation.';
            if (sens === 'high') {
                detailText = 'High water-demand crops can wait for natural rainfall. Avoid heavy irrigation today.';
            } else {
                detailText = 'Use expected rainfall as free irrigation and save water.';
            }
        } else {
            if (humidity < 40 && temp > 30) {
                mainText = 'Hot and dry – irrigation needed.';
                detailText = 'Soil will lose water quickly. Plan irrigation, especially for vegetables and fruit crops.';
            } else if (humidity > 80 && temp < 26) {
                mainText = 'Moist conditions – light irrigation only.';
                detailText = 'Excess water can cause root diseases. Check soil before watering.';
            } else {
                mainText = 'Moderate conditions – normal irrigation.';
                detailText = 'Follow regular irrigation schedule based on soil and crop stage.';
            }
        }

        document.getElementById('waterAdviceMain').textContent = mainText;
        document.getElementById('waterAdviceDetail').textContent = detailText;
    }


    updateFarmingTips(current, forecast) {
        const temp = current.main.temp;
        const humidity = current.main.humidity;
        const wind = current.wind.speed * 3.6;
        const desc = current.weather[0].description.toLowerCase();
        const willRainSoon = forecast.list.slice(0, 8).some(i =>
            i.weather[0].main.toLowerCase().includes('rain')
        );

        const tips = [];

        if (temp >= 18 && temp <= 30) {
            tips.push({
                icon: 'fas fa-seedling',
                title: 'Good time for sowing',
                text: 'Temperature is suitable for sowing crops like maize, pulses and many vegetables with good quality seed.',
                tag: 'Seed & sowing',
                risk: 'low'
            });
        } else if (temp < 15) {
            tips.push({
                icon: 'fas fa-icicles',
                title: 'Cold conditions – protect crops',
                text: 'Delay sowing of sensitive seeds and protect seedlings with mulching or low tunnels.',
                tag: 'Cold weather',
                risk: 'medium'
            });
        } else if (temp > 35) {
            tips.push({
                icon: 'fas fa-sun',
                title: 'High heat – crop stress',
                text: 'Use heat-tolerant varieties and irrigate in early morning or evening to reduce stress.',
                tag: 'Heat stress',
                risk: 'high'
            });
        }

        if (willRainSoon) {
            tips.push({
                icon: 'fas fa-cloud-rain',
                title: 'Rain expected',
                text: 'Avoid pesticide/fertilizer spraying just before rain to prevent wash-off.',
                tag: 'Rain & spraying',
                risk: 'medium'
            });
        }

        if (humidity > 85) {
            tips.push({
                icon: 'fas fa-exclamation-triangle',
                title: 'High humidity – disease risk',
                text: 'Increase air movement and watch for fungal diseases like blight and mildew.',
                tag: 'Disease management',
                risk: 'high'
            });
        }

        if (wind > 30) {
            tips.push({
                icon: 'fas fa-wind',
                title: 'Strong winds – support crops',
                text: 'Provide staking for tall crops and secure shade-net/greenhouse structures.',
                tag: 'Wind safety',
                risk: 'medium'
            });
        }

        if (!willRainSoon && temp >= 20 && temp <= 32 && humidity < 80) {
            tips.push({
                icon: 'fas fa-tractor',
                title: 'Weather suitable for harvest',
                text: 'Dry and moderate conditions are good for harvesting grains and vegetables.',
                tag: 'Harvest now',
                risk: 'low'
            });
        } else {
            tips.push({
                icon: 'fas fa-clipboard-list',
                title: 'Plan harvest carefully',
                text: 'If heavy rain or extreme temperature is expected, postpone harvest of perishable crops.',
                tag: 'Harvest planning',
                risk: 'medium'
            });
        }

        if (desc.includes('fog') || desc.includes('mist')) {
            tips.push({
                icon: 'fas fa-smog',
                title: 'Foggy conditions',
                text: 'Avoid very early irrigation and watch for fungal diseases on leaves.',
                tag: 'Fog management',
                risk: 'medium'
            });
        }

        const container = document.getElementById('farmingTips');
        container.innerHTML = tips.map(t => `
            <div class="farming-tip">
                <h4><i class="${t.icon}"></i> ${t.title}</h4>
                <p>${t.text}</p>
                <span class="tip-tag">${t.tag}</span>
                <span class="tip-risk ${t.risk}">${t.risk === 'high' ? 'High risk' : t.risk === 'medium' ? 'Caution' : 'Safe'}</span>
            </div>
        `).join('');
    }


    updateRiskSummary(current, forecast) {
        const temp = current.main.temp;
        const humidity = current.main.humidity;
        const wind = current.wind.speed * 3.6;
        const willRainSoon = forecast.list.slice(0, 8).some(i =>
            i.weather[0].main.toLowerCase().includes('rain')
        );

        let score = 0;
        if (temp < 15 || temp > 35) score++;
        if (humidity > 85) score++;
        if (wind > 40) score++;
        if (willRainSoon) score++;

        const badge = document.getElementById('riskBadge');

        if (score <= 1) {
            badge.textContent = 'Safe';
            badge.className = 'risk-badge risk-low';
        } else if (score === 2) {
            badge.textContent = 'Caution';
            badge.className = 'risk-badge risk-medium';
        } else {
            badge.textContent = 'High risk';
            badge.className = 'risk-badge risk-high';
        }
    }

    updateCropPlanner() {
        if (!this.lastCurrent) return;

        const crop = document.getElementById('cropSelect').value;
        const soil = document.getElementById('soilSelect').value;
        const season = document.getElementById('plannerSeason').value;

        const temp = this.lastCurrent.main.temp;
        const humidity = this.lastCurrent.main.humidity;

        const statusEl = document.getElementById('plannerStatus');
        const msgEl = document.getElementById('plannerMessage');
        const ul = document.getElementById('plannerBullets');
        ul.innerHTML = '';

        let status = 'Moderate';
        let statusClass = 'caution';
        const bullets = [];

        if (crop === 'rice') {
            if (season === 'kharif' && temp >= 22 && temp <= 32 && humidity > 70) {
                status = 'Good sowing window';
                statusClass = 'good';
                bullets.push('Standing water or puddled field is preferred for transplanting.');
                bullets.push('Use 20–30 kg certified seed per acre depending on variety.');
            } else {
                status = 'Not ideal for rice sowing now';
                statusClass = 'bad';
                bullets.push('Rice prefers warm and humid monsoon conditions.');
            }
        } else if (crop === 'wheat') {
            if (season === 'rabi' && temp >= 12 && temp <= 24) {
                status = 'Good sowing window';
                statusClass = 'good';
                bullets.push('Maintain fine tilth with good seed–soil contact.');
                bullets.push('Use around 40–50 kg seed per acre based on variety.');
            } else {
                bullets.push('Wheat performs better in cool, dry winter conditions.');
            }
        } else if (crop === 'maize' || crop === 'millets') {
            if (temp >= 20 && temp <= 32) {
                status = 'Good sowing window';
                statusClass = 'good';
                bullets.push('Avoid waterlogging especially in black soils.');
                bullets.push('Maintain row spacing of 45–60 cm for good aeration.');
            } else if (temp < 18) {
                bullets.push('Temperature is slightly low; germination may be slow.');
            } else {
                bullets.push('Very high temperature can reduce germination and vigor.');
            }
        } else if (crop === 'pulses') {
            if (temp >= 20 && temp <= 30 && humidity < 80) {
                status = 'Good sowing window';
                statusClass = 'good';
                bullets.push('Pulses prefer well-drained soils; avoid standing water.');
                bullets.push('Use treated seed to reduce soil-borne disease risk.');
            } else {
                bullets.push('Too much moisture can cause disease in pulses.');
            }
        } else if (crop === 'vegetables' || crop === 'fruits') {
            if (temp >= 18 && temp <= 32) {
                status = 'Generally favourable for many vegetables and fruit crops';
                statusClass = 'good';
                bullets.push('Plan staggered sowing/planting to spread harvest.');
                bullets.push('Mulching helps conserve soil moisture and suppress weeds.');
            } else {
                bullets.push('Protect sensitive crops from frost or heat stress as needed.');
            }
        }

        if (soil === 'sandy') {
            bullets.push('Sandy soils drain quickly – split irrigation into smaller, frequent doses.');
        } else if (soil === 'black') {
            bullets.push('Black soils hold water longer – avoid over-irrigation to prevent waterlogging.');
        } else if (soil === 'red') {
            bullets.push('Red soils respond well to organic matter; add FYM/compost where possible.');
        } else if (soil === 'loam') {
            bullets.push('Loam soils are ideal; keep structure good with crop rotation and organics.');
        }

        bullets.push(`Current temp: ${temp.toFixed(1)}°C, humidity: ${humidity}% (approx).`);

        statusEl.textContent = status;
        statusEl.className = `planner-status ${statusClass}`;
        msgEl.textContent = 'Recommendations are approximate and meant to support planning.';
        bullets.forEach(b => {
            const li = document.createElement('li');
            li.textContent = b;
            ul.appendChild(li);
        });
    }


    saveNote() {
        const input = document.getElementById('noteInput');
        const text = input.value.trim();
        if (!text) return;

        const notes = this.getStoredNotes();
        const note = {
            id: Date.now(),
            text,
            date: new Date().toLocaleString('en-IN')
        };
        notes.unshift(note);
        localStorage.setItem('farmer-notes', JSON.stringify(notes));

        input.value = '';
        this.renderNotes(notes);
    }

    loadNotesFromStorage() {
        const notes = this.getStoredNotes();
        this.renderNotes(notes);
    }

    getStoredNotes() {
        try {
            const raw = localStorage.getItem('farmer-notes');
            return raw ? JSON.parse(raw) : [];
        } catch (e) {
            return [];
        }
    }

    renderNotes(notes) {
        const list = document.getElementById('notesList');
        list.innerHTML = '';
        notes.forEach(n => {
            const li = document.createElement('li');
            li.innerHTML = `
                <span class="note-text">${n.text}</span>
                <span class="note-meta">${n.date}</span>
            `;
            list.appendChild(li);
        });
    }


    switchToCelsius() {
        if (this.isCelsius) return;
        this.isCelsius = true;
        document.getElementById('celsiusBtn').classList.add('active');
        document.getElementById('fahrenheitBtn').classList.remove('active');
        document.getElementById('tempUnit').textContent = '°C';
        if (this.currentLocation) this.loadWeather(this.currentLocation);
    }

    switchToFahrenheit() {
        if (!this.isCelsius) return;
        this.isCelsius = false;
        document.getElementById('celsiusBtn').classList.remove('active');
        document.getElementById('fahrenheitBtn').classList.add('active');
        document.getElementById('tempUnit').textContent = '°F';
        if (this.currentLocation) this.loadWeather(this.currentLocation);
    }

    celsiusToDisplay(celsius) {
        return this.isCelsius ? celsius : (celsius * 9 / 5 + 32);
    }


    formatDateTime(date) {
        return date.toLocaleDateString('en-IN', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    }

    showLoading() {
        document.getElementById('loading').classList.remove('hidden');
        document.getElementById('error').classList.add('hidden');
    }

    hideLoading() {
        document.getElementById('loading').classList.add('hidden');
    }

    showError(msg) {
        document.getElementById('errorMsg').textContent = msg;
        document.getElementById('error').classList.remove('hidden');
        document.getElementById('loading').classList.add('hidden');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new WeatherDashboard();
});
