/**
 * Backup Export Page JavaScript
 * Handles backup and export functionality including:
 * - Complete backup as a background job (built by a server-side worker,
 *   polled here, offered as a download link once ready)
 * - Exporting notes, attachments, and structured data
 * - Loading workspace selection for exports
 */

// ========================================
// Download Functions
// ========================================

/**
 * Download all notes as a ZIP file
 */
function startDownload() {
    window.location.href = 'api_export_entries.php';
}

/**
 * Download structured export (notes with folder structure) as a ZIP file
 * Exports the selected workspace or all workspaces if none selected
 */
function startStructuredExport() {
    var workspaceSelect = document.getElementById('structuredExportWorkspaceSelect');
    var workspace = workspaceSelect ? workspaceSelect.value : '';
    var skipS3 = document.getElementById('structuredExportSkipS3');

    var params = [];
    if (workspace) {
        params.push('workspace=' + encodeURIComponent(workspace));
    }
    if (skipS3 && skipS3.checked) {
        params.push('skip_s3_attachments=1');
    }
    window.location.href = 'api_export_structured.php' + (params.length ? '?' + params.join('&') : '');
}

/**
 * Download all attachments as a ZIP file
 */
function startAttachmentsDownload() {
    window.location.href = 'api_export_attachments.php';
}

// ========================================
// Workspace Management
// ========================================

/**
 * Load available workspaces into the structured export dropdown
 * Fetches workspaces from API and pre-selects the current workspace
 */
function loadWorkspacesForStructuredExport() {
    var select = document.getElementById('structuredExportWorkspaceSelect');
    if (!select) return;

    fetch('/api/v1/workspaces', {
        method: 'GET',
        headers: { 'Accept': 'application/json' },
        credentials: 'same-origin'
    })
    .then(function(response) { return response.json(); })
    .then(function(data) {
        if (data.success && data.workspaces) {
            select.innerHTML = '';

            // Get current workspace from global variable (set by PHP)
            var currentWorkspace = (typeof window.selectedWorkspace !== 'undefined') ? window.selectedWorkspace : '';

            // Populate dropdown with workspace options
            data.workspaces.forEach(function(ws) {
                var option = document.createElement('option');
                option.value = ws.name;
                option.textContent = ws.name;
                if (ws.name === currentWorkspace) {
                    option.selected = true;
                }
                select.appendChild(option);
            });

            // If no workspace was pre-selected, select the first one by default
            if (!currentWorkspace && data.workspaces.length > 0) {
                select.value = data.workspaces[0].name;
            }
        }
    })
    .catch(function(error) {
        console.error('Error loading workspaces:', error);
        select.innerHTML = '<option value="">Error loading workspaces</option>';
    });
}

// ========================================
// Complete Backup as a Background Job
// ========================================
//
// The archive is built by a detached worker process (api_backup_job.php):
// a synchronous build inside the POST cannot survive the timeout of a proxy
// sitting in front of the instance for large accounts, and would occupy a
// php-fpm worker for many minutes. Here the page starts the job, polls its
// status, and shows a download link once the file is ready (the download is
// never started on the user's behalf); the download itself streams
// immediately so no timeout applies. A page reload while the build runs
// picks the job back up.

var backupJob = {
    config: null,
    pollTimer: null,
    // Bumped whenever polling starts or stops, so an answer still in flight
    // from an earlier round is ignored
    pollRound: 0,
    jobId: '',
    cancelRequested: false,
    connectionLost: false
};

var BACKUP_JOB_POLL_MS = 2500;
// A request sent into a dropped connection can stay pending for minutes, and
// a browser only opens a few per server: without a limit the stuck ones would
// hold back every later request, the cancel included.
var BACKUP_JOB_REQUEST_TIMEOUT_MS = 10000;

function backupJobConfig() {
    if (backupJob.config) return backupJob.config;
    var el = document.getElementById('backup-export-config');
    try {
        backupJob.config = JSON.parse(el ? el.textContent : '{}') || {};
    } catch (e) {
        backupJob.config = {};
    }
    backupJob.config.i18n = backupJob.config.i18n || {};
    return backupJob.config;
}

function backupJobText(key, fallback, vars) {
    var template = backupJobConfig().i18n[key] || fallback;
    if (vars) {
        for (var k in vars) {
            template = String(template).split('{{' + k + '}}').join(String(vars[k]));
        }
    }
    return template;
}

function backupJobFormatBytes(bytes) {
    if (bytes === null || bytes === undefined) return '';
    var units = ['B', 'KB', 'MB', 'GB', 'TB'];
    var i = 0, v = bytes;
    while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
    return (i === 0 ? v : v.toFixed(1)) + ' ' + units[i];
}

function backupJobElements() {
    return {
        form: document.getElementById('completeBackupForm'),
        button: document.getElementById('completeBackupBtn'),
        spinner: document.getElementById('backupSpinner'),
        spinnerText: document.getElementById('backupSpinnerText'),
        hint: document.getElementById('backupJobHint'),
        error: document.getElementById('backupJobError'),
        ready: document.getElementById('backupJobReady'),
        readyText: document.getElementById('backupJobReadyText'),
        downloadLink: document.getElementById('backupJobDownloadLink'),
        discardBtn: document.getElementById('backupJobDiscardBtn'),
        cancelBtn: document.getElementById('backupJobCancelBtn')
    };
}

function backupJobShow(el, visible) {
    if (!el) return;
    el.classList.toggle('initially-hidden', !visible);
    if (el.id === 'backupSpinner') {
        el.style.display = visible ? 'inline-flex' : 'none';
        el.setAttribute('aria-hidden', visible ? 'false' : 'true');
    }
}

function backupJobResetUi() {
    var els = backupJobElements();
    backupJobShow(els.spinner, false);
    backupJobShow(els.hint, false);
    backupJobShow(els.error, false);
    backupJobShow(els.ready, false);
    if (els.button) {
        els.button.disabled = false;
        els.button.setAttribute('aria-disabled', 'false');
    }
}

function backupJobRenderRunning(job) {
    var els = backupJobElements();
    backupJobShow(els.error, false);
    backupJobShow(els.ready, false);
    backupJobShow(els.spinner, true);
    backupJobShow(els.hint, true);
    if (els.button) {
        els.button.disabled = true;
        els.button.setAttribute('aria-disabled', 'true');
    }
    if (els.cancelBtn) els.cancelBtn.disabled = backupJob.cancelRequested;
    if (els.spinnerText) {
        els.spinnerText.textContent = backupJobRunningText(job);
    }
}

function backupJobRunningText(job) {
    if (backupJob.cancelRequested) {
        return backupJob.connectionLost
            ? backupJobText('cancelWaiting', 'Connection to the server lost. The preparation will be cancelled as soon as the connection is back.')
            : backupJobText('cancelling', 'Cancelling...');
    }
    if (backupJob.connectionLost) {
        return backupJobText('connectionLost', 'Connection to the server lost, trying again...');
    }
    return job.status === 'queued'
        ? backupJobText('queued', 'Export queued...')
        : backupJobText('preparing', 'Preparing the archive...');
}

function backupJobRenderReady(job) {
    var els = backupJobElements();
    backupJobResetUi();
    backupJobShow(els.ready, true);
    if (els.readyText) {
        els.readyText.textContent = backupJobText(
            'ready',
            'Your archive is ready ({{size}}). It stays available here for 24 hours.',
            { size: backupJobFormatBytes(job.size) }
        );
    }
    var url = 'api_backup_job.php?action=download&job_id=' + encodeURIComponent(job.id);
    if (els.downloadLink) els.downloadLink.setAttribute('href', url);
    if (els.discardBtn) els.discardBtn.dataset.jobId = job.id;
}

function backupJobRenderError(message) {
    var els = backupJobElements();
    backupJobResetUi();
    backupJobShow(els.error, true);
    if (els.error) els.error.textContent = message;
}

function backupJobStopPolling() {
    backupJob.pollRound++;
    if (backupJob.pollTimer) {
        clearTimeout(backupJob.pollTimer);
        backupJob.pollTimer = null;
    }
}

/** fetch() of the job endpoint as JSON, given up after a few seconds. */
function backupJobRequest(url, options) {
    var controller = new AbortController();
    var timer = setTimeout(function() { controller.abort(); }, BACKUP_JOB_REQUEST_TIMEOUT_MS);
    return fetch(url, Object.assign({ credentials: 'same-origin', signal: controller.signal }, options || {}))
        .then(function(r) { return r.json(); })
        .finally(function() { clearTimeout(timer); });
}

function backupJobDiscardRequest(jobId) {
    var body = new FormData();
    body.append('action', 'discard');
    body.append('csrf_token', backupJobConfig().csrfToken || '');
    body.append('job_id', jobId);
    return backupJobRequest('api_backup_job.php', { method: 'POST', body: body });
}

function backupJobHandleState(job) {
    if (job && (job.status === 'queued' || job.status === 'running')) {
        backupJobRenderRunning(job);
        return;
    }
    backupJobStopPolling();
    if (!job) {
        // Cancelled from another tab, or lost with the server's temp files
        backupJobResetUi();
    } else if (job.status === 'done') {
        backupJobRenderReady(job);
    } else if (job.status === 'error') {
        backupJobRenderError(backupJobText('error', 'The export failed: {{error}}', { error: job.error || 'unknown' }));
    }
}

/**
 * Follow a job until it ends. Each round asks for its state, or, once the
 * user cancelled, asks for its removal: a cancel clicked while the connection
 * is down is thereby sent again until the server has answered it.
 */
function backupJobStartPolling(jobId) {
    backupJobStopPolling();
    backupJob.jobId = jobId;
    backupJob.cancelRequested = false;
    backupJob.connectionLost = false;
    backupJobPoll();
}

function backupJobPoll() {
    backupJobStopPolling();
    var round = backupJob.pollRound;
    var cancelling = backupJob.cancelRequested;
    var request = cancelling
        ? backupJobDiscardRequest(backupJob.jobId)
        : backupJobRequest('api_backup_job.php?action=status&job_id=' + encodeURIComponent(backupJob.jobId));

    request
        .then(function(data) {
            if (round !== backupJob.pollRound) return;
            backupJob.connectionLost = false;
            if (cancelling) {
                backupJobStopPolling();
                if (data.success) {
                    backupJobResetUi();
                } else {
                    backupJobRenderError(backupJobText('cancelError', 'Cannot cancel the preparation: {{error}}', { error: data.error || 'unknown' }));
                }
            } else if (data.success) {
                backupJobHandleState(data.job);
            }
        })
        .catch(function() {
            if (round !== backupJob.pollRound) return;
            backupJob.connectionLost = true;
            backupJobRenderRunning({ status: 'running' });
        })
        .then(function() {
            // Unchanged round: the job is still being followed
            if (round === backupJob.pollRound) {
                backupJob.pollTimer = setTimeout(backupJobPoll, BACKUP_JOB_POLL_MS);
            }
        });
}

function backupJobCancel() {
    if (!backupJob.jobId || backupJob.cancelRequested) return;
    backupJob.cancelRequested = true;
    backupJobRenderRunning({ status: 'running' });
    // At once, without waiting for the status request in flight
    backupJobPoll();
}

function backupJobStart(form) {
    var body = new FormData();
    body.append('action', 'start');
    body.append('csrf_token', backupJobConfig().csrfToken || '');
    var userSelect = form.querySelector('[name="selected_user_id"]');
    if (userSelect && userSelect.value) body.append('selected_user_id', userSelect.value);
    var skipS3 = form.querySelector('[name="skip_s3_attachments"]');
    if (skipS3 && skipS3.checked) body.append('skip_s3_attachments', '1');

    fetch('api_backup_job.php', { method: 'POST', credentials: 'same-origin', body: body })
        .then(function(r) { return r.json(); })
        .then(function(data) {
            if (!data.success || !data.job) {
                backupJobRenderError(backupJobText('startError', 'Cannot start the export: {{error}}', { error: data.error || 'unknown' }));
                return;
            }
            backupJobStartPolling(data.job.id);
            backupJobRenderRunning(data.job);
        })
        .catch(function(e) {
            backupJobRenderError(backupJobText('startError', 'Cannot start the export: {{error}}', { error: e.message }));
        });
}

function backupJobResume() {
    // An export started earlier (or on another tab) may be running or ready:
    // pick it up instead of showing a blank section.
    fetch('api_backup_job.php?action=status', { credentials: 'same-origin' })
        .then(function(r) { return r.json(); })
        .then(function(data) {
            if (!data.success || !data.job) return;
            if (data.job.status === 'queued' || data.job.status === 'running') {
                backupJobStartPolling(data.job.id);
                backupJobRenderRunning(data.job);
            } else if (data.job.status === 'done') {
                backupJobRenderReady(data.job);
            }
            // A failed job from an earlier visit is not resurfaced: the user
            // already saw the error when it happened, or will simply retry.
        })
        .catch(function() { /* no job to resume */ });
}

// ========================================
// Initialization
// ========================================

/**
 * Initialize all page functionality when DOM is ready
 */
function initializePage() {
    // Load workspaces for structured export dropdown
    loadWorkspacesForStructuredExport();

    // Complete backup runs as a background job
    var form = document.getElementById('completeBackupForm');
    if (form) {
        form.addEventListener('submit', function(e) {
            e.preventDefault();
            backupJobStart(form);
        });
    }

    var discardBtn = document.getElementById('backupJobDiscardBtn');
    if (discardBtn) {
        discardBtn.addEventListener('click', function() {
            backupJobDiscardRequest(discardBtn.dataset.jobId || '')
                .then(function() { backupJobResetUi(); })
                .catch(function() { backupJobResetUi(); });
        });
    }

    var cancelBtn = document.getElementById('backupJobCancelBtn');
    if (cancelBtn) {
        cancelBtn.addEventListener('click', backupJobCancel);
    }

    backupJobResume();
}

// Run initialization when page loads
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializePage);
} else {
    initializePage();
}
