// site.js — infraestructura JS compartida por todas las vistas.
// Base corregida a partir de MaterialFlow (ver ejemplos/CONTEXTO-MaterialFlow.md §Diferencias).
// Contenido: tema claro/oscuro · TomSelect auto · mixins SweetAlert2 · CreateTable · GetData ·
//            escapeHtml · fechas · fillTemplate · reload con mensaje · cookies de filtros · lock-min/max

(() => {
    'use strict'

    const getStoredTheme = () => localStorage.getItem('theme')
    const setStoredTheme = theme => localStorage.setItem('theme', theme)

    const getPreferredTheme = () => {
        const storedTheme = getStoredTheme()
        if (storedTheme) {
            return storedTheme
        }

        return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
    }

    const setTheme = theme => {
        if (theme === 'auto') {
            document.documentElement.setAttribute('data-bs-theme', (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'))
        } else {
            document.documentElement.setAttribute('data-bs-theme', theme)
        }
    }

    setTheme(getPreferredTheme())

    const showActiveTheme = (theme, focus = false) => {
        const themeSwitcher = document.querySelector('#bd-theme')

        if (!themeSwitcher) {
            return
        }

        const themeSwitcherText = document.querySelector('#bd-theme-text')
        const activeThemeIcon = document.querySelector('.theme-icon-active')
        const btnToActive = document.querySelector(`[data-bs-theme-value="${theme}"]`)
        const svgOfActiveBtn = btnToActive.querySelector('.theme-icon').dataset.icon
        const themeChecks = document.querySelectorAll('.theme-check')

        document.querySelectorAll('[data-bs-theme-value]').forEach(element => {
            element.classList.remove('active')
            element.setAttribute('aria-pressed', 'false')
        })

        themeChecks.forEach(x => x.classList.add('d-none'));
        btnToActive.querySelector('.theme-check').classList.remove('d-none')
        btnToActive.classList.add('active')
        btnToActive.setAttribute('aria-pressed', 'true')
        activeThemeIcon.classList.remove('bi-sun-fill')
        activeThemeIcon.classList.remove('bi-moon-stars-fill')
        activeThemeIcon.classList.remove('bi-circle-half')
        activeThemeIcon.classList.add(svgOfActiveBtn)

        const themeSwitcherLabel = `${themeSwitcherText.textContent} (${btnToActive.dataset.bsThemeValue})`
        themeSwitcher.setAttribute('aria-label', themeSwitcherLabel)

        if (focus) {
            themeSwitcher.focus()
        }
    }

    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
        const storedTheme = getStoredTheme()
        if (storedTheme !== 'light' && storedTheme !== 'dark') {
            setTheme(getPreferredTheme())
        }
    })

    window.addEventListener('DOMContentLoaded', () => {
        showActiveTheme(getPreferredTheme())

        document.querySelectorAll('[data-bs-theme-value]')
            .forEach(toggle => {
                toggle.addEventListener('click', () => {
                    const theme = toggle.getAttribute('data-bs-theme-value')
                    setStoredTheme(theme)
                    setTheme(theme)
                    showActiveTheme(theme, true)
                })
            })
    })

    // Selects estáticos (opciones ya renderizadas por Razor) con class="js-tomselect"
    window.initTomSelects = () => {
        document.querySelectorAll("select.js-tomselect").forEach(el => {
            new TomSelect(el, {
                maxItems: 1,
                create: false,
                sortField: { field: "text", direction: "asc" },
                maxOptions: 1000
            });
        });
    };

    document.addEventListener("DOMContentLoaded", () => {
        window.initTomSelects();
    });
})()


// ─── SweetAlert2: los 3 únicos sabores permitidos ─────────────────────────────

var toastMixin = Swal.mixin({
    toast: true,
    icon: 'success',
    title: 'General Title',
    position: 'top-right',
    showConfirmButton: false,
    timer: 3000,
    timerProgressBar: true,
    didOpen: (toast) => {
        toast.addEventListener('mouseenter', Swal.stopTimer)
        toast.addEventListener('mouseleave', Swal.resumeTimer)
    }
});

var _Swal = Swal.mixin({
    confirmButtonText: 'Aceptar',
    cancelButtonText: 'Cancelar',
    showCancelButton: true,
    confirmButtonColor: "#e17100",
    cancelButtonColor: "#d33",
    allowOutsideClick: false,
    width: '70em'
});

var _swalImportant = Swal.mixin({
    showConfirmButton: false,
    showCancelButton: false,
    allowOutsideClick: false,
    customClass: { container: 'swal-important-container' }
});


// ─── Token anti-forgery ───────────────────────────────────────────────────────

function GetAntiForgeryToken() {
    const input = document.querySelector('input[name="__RequestVerificationToken"]');
    return input ? input.value : null;
}


// ─── DataTables ───────────────────────────────────────────────────────────────

function createCellPos(n) {
    var ordA = 'A'.charCodeAt(0);
    var ordZ = 'Z'.charCodeAt(0);
    var len = ordZ - ordA + 1;
    var s = "";

    while (n >= 0) {
        s = String.fromCharCode(n % len + ordA) + s;
        n = Math.floor(n / len) - 1;
    }

    return s;
}

async function CreateTable(options) {
    if (!options.hasOwnProperty('id')) {
        _Swal.fire({
            icon: 'error',
            title: 'Missing table selector',
            text: 'You need to add the table selector to the options'
        })
        return;
    }
    if (!options.hasOwnProperty('path')) {
        if (!options.hasOwnProperty('table')) {
            _Swal.fire({
                icon: 'error',
                title: 'Missing data source',
                text: 'You need to add the path to get the data or a table with the data loaded'
            })
            return;
        }
    }
    $(options.id).empty();
    let _data;
    if (options.hasOwnProperty('path')) {
        const data = new URLSearchParams();
        const token = GetAntiForgeryToken();
        if (token) data.append('__RequestVerificationToken', token);

        for (var d in options.data) {
            data.append(d, options.data[d]);
        }

        const url = options.path.startsWith('/') && !options.path.startsWith(_host + '/') ? _host + options.path : options.path;
        _data = fetch(url, {
            method: options.restMethod == null ? 'post' : options.restMethod,
            body: data
        }).then(response => response.json());
    } else {
        _data = options.table;
    }
    var _buttons = ['pageLength'];
    if (!options.hideExportButton) {
        _buttons.push({
            extend: 'excelHtml5',
            text: '<i class="fs-5 bi-file-earmark-excel"></i> <span class="ms-1 d-none d-sm-inline export-excel">Exportar a Excel</span>',
            className: 'btn-success',
            title: null,
            filename: (options.hasOwnProperty('fileName') ? options.fileName : 'Reporte')
        });
    }

    var _options = {
        layout: {
            topStart: {
                buttons: _buttons
            },
            topEnd: {
                search: {
                    placeholder: 'Filtrar'
                }
            },
            bottomEnd: {
                paging: {
                    numbers: 3
                }
            }
        },
        lengthMenu: [
            [10, 25, 50],
            ['10 filas', '25 filas', '50 filas']
        ],
        scrollX: true,
    }

    _options.data = await _data;
    if (options.dataSrc != null && options.dataSrc.length > 0)
        _options.data = _options.data[options.dataSrc];

    if (options.columns == null) {
        _options.columns = [];
        for (var key in _options.data[0]) {
            var _title = key.replace(/([A-Z])/g, " $1");
            _title = _title.charAt(0).toUpperCase() + _title.slice(1);

            _options.columns.push({
                data: key,
                title: _title
            });
        }
    } else {
        _options.columns = options.columns;
    }

    if (options.hasOwnProperty('dateColumns')) {
        $(options.dateColumns).each((k, v) => {
            _options.columns.find(x => x.data == v)['render'] = function (data, type, row) {
                return type === 'sort' ? data : moment(data).format('hh:mm A DD MMM YYYY');
            }
        });
    }

    // El botón de Excel solo existe si no se pidió hideExportButton
    if (!options.hideExportButton) {
        _options.layout.topStart.buttons[1].customize = function (xlsx) {
            if (options.hasOwnProperty('dateColumns')) {
                var styles = xlsx.xl['styles.xml'];
                var nFmt = '<numFmt numFmtId="777" formatCode="DD/MM/YYYY HH:mm:ss"/>';
                $('numFmts', styles).append(nFmt);
                var style = '<xf numFmtId="777" fontId="0" fillId="0" borderId="0" applyFont="1" applyFill="1" applyBorder="1" xfId="0" applyNumberFormat="1"/>';
                var el = $('cellXfs', styles);
                el.append(style);
                var styleIdx = $('xf', el).length - 1;
                var sheet = xlsx.xl.worksheets['sheet1.xml'];
                $.each(options.dateColumns, function (k, text) {
                    let id = _options.columns.findIndex(x => x.data == text)
                    $('row c[r^="' + createCellPos(id) + '"]', sheet).attr('s', styleIdx);
                });
            }
        }

        _options.layout.topStart.buttons[1].exportOptions = {
            ...(options.exportOptions || {}),
            format: {
                body: function (data, row, column, node) {
                    if (options.hasOwnProperty('dateColumns') && options.dateColumns.includes(_options.columns[column].data)) {
                        // fecha formateada → número serial de Excel (fecha real, ordenable)
                        let dval = new Date(moment(data, 'hh:mm A DD MMM YYYY'));
                        return 25569.0 + ((dval.getTime() - (dval.getTimezoneOffset() * 60 * 1000)) / (1000 * 60 * 60 * 24));
                    }
                    return data;
                }
            }
        }
    }

    // Opciones propias de CreateTable: no se pasan a DataTables
    const ownOptions = ['id', 'data', 'table', 'path', 'restMethod', 'fileName', 'columns', 'dataSrc', 'callback',
        'dateColumns', 'hideExportButton', 'exportOptions', 'dt'];

    // Cualquier otra opción nativa de DataTables se pasa tal cual (paging, order, createdRow, autoWidth...)
    Object.entries(options).forEach(function ([key, value]) {
        if (ownOptions.indexOf(key) == -1)
            _options[key] = value;
    });

    // dt: { ... } agrupa opciones nativas de DataTables (se aplican al final)
    if (options.dt != null) {
        Object.assign(_options, options.dt);
    }

    if (DataTable.isDataTable(options.id)) {
        $(options.id).DataTable().clear().destroy();
    }

    if (options.hasOwnProperty('callback')) {
        _options["initComplete"] = (settings, json) => options.callback();
    }

    var table = $(options.id).DataTable(_options);
    $(table.table().header()).addClass('table-dark');

    return table;
}


// ─── GetData: ÚNICO punto de entrada para llamar al backend ───────────────────

async function GetData(options) {

    if (Array.isArray(options)) {
        const promises = options.map(o => GetData(o));
        return Promise.all(promises);
    }

    if (typeof options === 'string') {
        const path = options;
        options = {};
        options.path = path;
    }
    if (!options.hasOwnProperty('path')) {
        _Swal.fire({
            icon: 'error',
            title: 'Missing path',
            text: 'You need to add the path to get the data'
        });
        return;
    }

    // Rutas relativas a la raíz de la app: se les antepone _host (PathBase) automáticamente
    const url = options.path.startsWith('/') && !options.path.startsWith(_host + '/') ? _host + options.path : options.path;

    let _data = new FormData();
    const token = GetAntiForgeryToken();
    if (token) {
        _data.append('__RequestVerificationToken', token);
    }

    if (options.hasOwnProperty('data')) {
        Object.entries(options.data).forEach(([k, v]) => {
            _data.append(k, v ?? '');
        });
    }

    const fetchOpts = {
        method: 'post',
        body: _data
    };
    if (options.signal)
        fetchOpts.signal = options.signal;

    return fetch(url, fetchOpts)
        .then(response => {
            // [RoleAuthorize] con OIDC redirige a AccessDenied: fetch lo sigue y recibe 200 con HTML
            if (response.redirected && /AccessDenied|SignIn/i.test(response.url)) {
                throw new Error('No autorizado');
            }
            if (response.status === 200) {
                return response.text();
            }
            throw new Error(response.status === 400 ? 'Solicitud inválida (400)' : `Error ${response.status}`);
        })
        .then((text) => {
            let data;
            try {
                data = JSON.parse(text);
            } catch (err) {
                return text;
            }
            if (options.swalResponse) {
                if (data.icon === "success" && !options.preventReload) {
                    if (options.swalType == 'modal') {
                        _SwalReload(data, options.swalPath);
                    } else {
                        toastMixinReload(data, options.swalPath);
                    }
                } else {
                    if (options.swalType == 'modal') {
                        _Swal.fire(data);
                    } else {
                        toastMixin.fire(data);
                    }
                    if (data.icon == "success" && options.preventReload && options.didFinished) {
                        options.didFinished(data);
                    }
                }
            }
            return data;
        })
        .catch((error) => {
            if (error?.name === 'AbortError' && options?.silentAbort)
                return;
            toastMixin.fire({
                title: error.message ?? error,
                icon: 'error'
            });
        });
}


// ─── Texto y fechas ───────────────────────────────────────────────────────────

// Escapar TODO texto que venga de BD antes de meterlo en innerHTML / template literals / atributos
function escapeHtml(str) {
    if (str == null) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// datetime de SQL → "DD/MM/YYYY hh:mm AM/PM" (con moment, igual que las tablas)
function SqlDateToString(data) {
    if (data == null || data === '') return '—';
    return moment(data).format('DD/MM/YYYY hh:mm A');
}

const monthNameEs = (m) => new Intl.DateTimeFormat('es-MX', { month: 'long' })
    .format(new Date(2020, (parseInt(m, 10) || 1) - 1, 1))
    .replace(/^\p{L}/u, c => String(c).charAt(0).toUpperCase() + String(c).slice(1));

// "/Detalle/Index/{{guid}}" + { guid: 'x' } → "/Detalle/Index/x"
function fillTemplate(str, data, { encode = true, strict = false } = {}) {
    return str.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, key) => {
        const val = key.split('.').reduce((acc, k) => (acc == null ? acc : acc[k]), data);
        if (val == null) {
            if (strict) throw new Error(`Missing value for: ${key}`);
            console.warn(`Placeholder without value: ${key}`);
            return '';
        }
        const s = typeof val === 'string' ? val : String(val);
        return encode ? encodeURIComponent(s) : s;
    });
}


// ─── Mensaje que sobrevive al reload / redirect ───────────────────────────────

function toastMixinReload(data, path) {
    const values = data.values;
    delete data.values
    localStorage.setItem("mixin_data", JSON.stringify(data));
    if (path) {
        const finalPath = fillTemplate(path, values);
        window.location.href = finalPath.startsWith("/") ? _host + finalPath : finalPath;
    }
    else
        location.reload();
}

function _SwalReload(data, path) {
    const values = data.values;
    delete data.values
    localStorage.setItem("swal_data", JSON.stringify(data));
    if (path) {
        const finalPath = fillTemplate(path, values);
        window.location.href = finalPath.startsWith("/") ? _host + finalPath : finalPath;
    }
    else
        location.reload();
}

$(() => {
    let mixin_data = localStorage.getItem("mixin_data");
    if (mixin_data) {
        toastMixin.fire(JSON.parse(mixin_data));
        localStorage.removeItem("mixin_data");
    }
    let swal_data = localStorage.getItem("swal_data");
    if (swal_data) {
        _Swal.fire({ ...JSON.parse(swal_data), showCancelButton: false });
        localStorage.removeItem("swal_data");
    }
});


// ─── Filtros recordados en cookies (inputs con class="save-cookie" e id) ──────

function GetCookieValue(name) {
    let cookies = document.cookie.split(';');
    for (let cookie of cookies) {
        let [key, value] = cookie.trim().split('=');
        if (key === name) return decodeURIComponent(value ?? '');
    }
    return '';
}

function SaveValuesToCookies() {
    const pathSegments = window.location.pathname.split('/');
    const lastPart = pathSegments.pop() || pathSegments.pop();

    $('.save-cookie').each((_, e) => {
        if (e.id) {
            let val = e.type == 'checkbox' ? e.checked : $(e).val();
            document.cookie = `${lastPart}_${e.id}=${encodeURIComponent(val)}; path=/`;
        }
    })
}

function LoadValuesFromCookies() {
    const pathSegments = window.location.pathname.split('/');
    const lastPart = pathSegments.pop() || pathSegments.pop();

    $('.save-cookie').each((_, e) => {
        if (e.id) {
            const val = GetCookieValue(`${lastPart}_${e.id}`);
            if (e.type == 'checkbox')
                e.checked = val === 'true';
            else if (val !== '')
                $(e).val(val);
        }
    });
}


// ─── Inputs numéricos que no pueden pasar de su min/max (delegado: aplica a inputs creados después) ─

$(document).on('change input paste', '.lock-max', function () {
    const max = parseFloat(this.max);
    const num = parseFloat(this.value);
    if (!isNaN(num) && !isNaN(max) && num > max) this.value = max;
});

$(document).on('change input paste', '.lock-min', function () {
    const min = parseFloat(this.min) || 0;
    const num = parseFloat(this.value);
    if (!isNaN(num) && num < min) this.value = min;
});
