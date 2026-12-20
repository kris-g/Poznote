<?php
/**
 * Offline page - the notes and folders kept offline, laid out like the Shares
 * page (shared.php): a filter bar, folders as a tree with their notes, and
 * why each note is kept (lib/offline.php). The list comes from
 * GET /api/v1/offline/list (the manifest's rules); js/offline-list.js adds
 * which notes this browser does not hold yet.
 */
require_once __DIR__ . '/../page_bootstrap.php';
require_once __DIR__ . '/../lib/offline.php';

// Offline mode turned off (Settings > Offline notes): the page is not offered
if (!poznoteOfflineModeEnabled()) {
	header('Location: index.php');
	exit;
}

$pageWorkspace = trim(getWorkspaceFilter());
if ($pageWorkspace === '__last_opened__') {
	$pageWorkspace = '';
}
$currentLang = getUserLanguage();
// For the Information dialog: the rule "modified in the last N days"
$offlineDays = poznoteOfflineDays(getSetting('offline_notes_days', null), POZNOTE_OFFLINE_DEFAULT_DAYS, POZNOTE_OFFLINE_MAX_DAYS);
?>
<!DOCTYPE html>
<html lang="<?php echo htmlspecialchars($currentLang, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); ?>">
<head>
	<meta charset="utf-8"/>
	<meta http-equiv="X-UA-Compatible" content="IE=edge,chrome=1"/>
	<meta name="viewport" content="width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1"/>
	<title><?php echo getPageTitle(); ?></title>
	<meta name="color-scheme" content="dark light">
	<script src="js/theme-init.js?v=<?php echo rawurlencode(poznoteGetThemeAssetVersion()); ?>"></script>
	<script src="js/session-guard.js?v=<?php echo rawurlencode(poznoteGetThemeAssetVersion()); ?>"></script>
	<?php poznoteRenderStylesheets('shared'); ?>
	<script src="js/theme-manager.js?v=<?php echo rawurlencode(poznoteGetThemeAssetVersion()); ?>"></script>
	<?php poznoteRenderBrandIcons(); ?>
	<?php poznoteRenderUiCustomizationBootstrap(); ?>
</head>
<body class="shared-page shared-table-page offline-list-page has-icon-sidebar"
	data-workspace="<?php echo htmlspecialchars($pageWorkspace, ENT_QUOTES, 'UTF-8'); ?>"
	data-txt-error="<?php echo t_h('common.error', [], 'Error'); ?>"
	data-txt-untitled="<?php echo t_h('common.untitled', [], 'Untitled'); ?>"
	data-txt-table-name="<?php echo t_h('public.table.name', [], 'Name'); ?>"
	data-txt-table-reason="<?php echo t_h('offline.page.column_reason', [], 'Reason'); ?>"
	data-txt-table-actions="<?php echo t_h('public.table.actions', [], 'Actions'); ?>"
	data-txt-reason-note="<?php echo t_h('offline.page.reason_note', [], 'Kept offline'); ?>"
	data-txt-reason-folder="<?php echo t_h('offline.page.reason_folder', [], 'In a folder kept offline'); ?>"
	data-txt-reason-favorite="<?php echo t_h('offline.page.reason_favorite', [], 'Favorite'); ?>"
	data-txt-reason-recent="<?php echo t_h('offline.page.reason_recent', [], 'Modified in the last {{days}} days'); ?>"
	data-txt-reason-recent-one="<?php echo t_h('offline.page.reason_recent_one', [], 'Modified in the last day'); ?>"
	data-txt-folder-direct="<?php echo t_h('offline.page.folder_direct', [], 'Kept offline'); ?>"
	data-txt-folder-parent="<?php echo t_h('offline.page.folder_parent', [], 'Via a parent folder'); ?>"
	data-txt-folder-notes="<?php echo t_h('offline.page.folder_notes', [], 'All its notes kept offline'); ?>"
	data-txt-keep-note="<?php echo t_h('offline.page.keep_note', [], 'Keep this note offline even when the rules no longer keep it (a favorite, modified recently, in a folder kept offline)'); ?>"
	data-txt-stop-note="<?php echo t_h('offline.page.stop_note', [], 'Stop keeping this note offline (it may still be kept because it is a favorite, was modified recently or sits in a folder kept offline)'); ?>"
	data-txt-keep-folder="<?php echo t_h('offline.page.keep_folder', [], 'Keep this folder\'s notes offline even when the rules no longer keep them'); ?>"
	data-txt-stop-folder="<?php echo t_h('offline.page.stop_folder', [], 'Stop keeping this folder\'s notes offline (some may still be kept because they are favorites, were modified recently or sit in a folder kept offline)'); ?>"
	data-txt-keep-error="<?php echo t_h('offline.keep.error', [], 'The offline setting could not be saved.'); ?>"
	data-txt-not-in-browser="<?php echo t_h('notes_list.note_actions.not_available_offline', [], 'Not available offline in this browser'); ?>"
	data-txt-unsupported="<?php echo t_h('offline.unsupported', [], 'This browser cannot keep notes offline.'); ?>"
	data-txt-empty="<?php echo t_h('offline.page.empty', [], 'Nothing is available offline yet.'); ?>"
	data-txt-empty-hint="<?php echo t_h('offline.page.empty_hint', [], 'Choose "Keep offline" in the menu of a note or a folder. Your favorites and the notes modified in the last {{days}} days are kept too.'); ?>"
	data-txt-disabled="<?php echo t_h('offline.page.disabled', [], 'Offline notes are turned off.'); ?>"
	data-txt-disabled-hint="<?php echo t_h('offline.page.disabled_hint', [], 'Choose how many days of notes to keep in Settings, Offline notes.'); ?>"
	data-txt-no-notes="<?php echo t_h('offline.page.no_notes', [], 'No notes available offline.'); ?>"
	data-txt-own-account-only="<?php echo t_h('offline.page.own_account_only', [], 'Offline copies are only kept for your own account.'); ?>"
	data-txt-no-filter-results="<?php echo t_h('public.no_filter_results', [], 'No notes match your search.'); ?>"
	data-txt-expand-folder="<?php echo t_h('public.expand_folder', [], 'Expand folder'); ?>"
	data-txt-collapse-folder="<?php echo t_h('public.collapse_folder', [], 'Collapse folder'); ?>"
	data-txt-expand-all="<?php echo t_h('public.expand_all', [], 'Expand all'); ?>"
	data-txt-collapse-all="<?php echo t_h('public.collapse_all', [], 'Collapse all'); ?>">

	<?php include __DIR__ . '/../icon_sidebar.php'; ?>

	<div class="shared-container">
		<h1 class="poznote-page-title"><span class="poznote-page-title-name"><i class="lucide lucide-wifi-off"></i> <?php echo t_h('offline.page.title', [], 'Offline'); ?></span> <?php echo poznoteRenderPageTitleWorkspace($pageWorkspace); ?></h1>

		<div class="shared-filter-bar initially-hidden" id="sharedFilterBar">
			<?php // The filter folds behind a magnifier, first on the row of buttons (js/search-toggle.js) ?>
			<div class="filter-type-buttons pz-search-row">
				<?php echo poznoteRenderSearchToggle('offlineFilterWrapper', t('offline.page.filter_placeholder', [], 'Filter by name or folder...'), 'pz-toolbar-btn'); ?>
				<div class="filter-input-wrapper pz-search-collapsible is-search-collapsed" id="offlineFilterWrapper">
					<input
						type="text"
						id="filterInput"
						class="filter-input"
						placeholder="<?php echo t_h('offline.page.filter_placeholder', [], 'Filter by name or folder...'); ?>"
					/>
					<button id="clearFilterBtn" class="clear-filter-btn initially-hidden">
						<i class="lucide lucide-x"></i>
					</button>
				</div>
				<?php // Right of the magnifier: its chevron alone, its label in the tooltip; always there, greyed out while there is nothing to fold (js/offline-list.js) ?>
				<div class="shared-filter-tree-actions" id="sharedTreeToolbar">
					<button type="button" id="toggleAllFoldersBtn" class="pz-toolbar-btn" disabled title="<?php echo t_h('public.expand_all', [], 'Expand all'); ?>" aria-label="<?php echo t_h('public.expand_all', [], 'Expand all'); ?>">
						<i class="lucide lucide-chevron-down"></i>
					</button>
				</div>
				<?php // Right of the chevron: an icon button opening the reasons (js/select-menu.js), the select itself out of sight. Reasons no note has are hidden by js/offline-list.js, which also puts the day count in the recent one ?>
				<select id="reasonFilter" class="initially-hidden" aria-label="<?php echo t_h('offline.page.filter_reason', [], 'Filter by reason'); ?>">
					<option value=""><?php echo t_h('offline.page.reason_all', [], 'All reasons'); ?></option>
					<option value="note"><?php echo t_h('offline.page.reason_note', [], 'Kept offline'); ?></option>
					<option value="folder"><?php echo t_h('offline.page.reason_folder', [], 'In a folder kept offline'); ?></option>
					<option value="favorite"><?php echo t_h('offline.page.reason_favorite', [], 'Favorite'); ?></option>
					<option value="recent"></option>
				</select>
				<?php // Last on the row: which notes are kept offline, in a dialog, as on the Graph page ?>
				<button type="button" id="offlineInfoBtn" class="pz-toolbar-btn" aria-haspopup="dialog" aria-label="<?php echo t_h('common.information', [], 'Information'); ?>" title="<?php echo t_h('common.information', [], 'Information'); ?>">
					<i class="lucide lucide-info"></i>
				</button>
			</div>
		</div>

		<p id="offlineDeviceNotice" class="offline-list-notice initially-hidden"></p>

		<div class="shared-content">
			<div id="loadingSpinner" class="loading-spinner">
				<i class="lucide lucide-loader-2 lucide-spin"></i>
				<?php echo t_h('common.loading', [], 'Loading...'); ?>
			</div>
			<div id="sharedItemsContainer"></div>
			<div id="emptyMessage" class="empty-message initially-hidden">
				<p id="emptyMessageText"></p>
				<p id="emptyMessageHint" class="empty-hint"></p>
			</div>
		</div>
	</div>

	<!-- Information: which notes are kept offline, which files, and what goes first -->
	<div id="offlineInfoModal" class="modal" role="dialog" aria-modal="true" aria-labelledby="offlineInfoModalTitle">
		<div class="modal-content">
			<div class="modal-header">
				<h3 id="offlineInfoModalTitle"><?php echo t_h('offline.info.title', [], 'Which notes are available offline?'); ?></h3>
			</div>
			<div class="modal-body">
				<p><?php echo t_h('offline.info.intro', [], 'Poznote keeps a copy of some notes in this browser, so you can read and edit them without an internet connection. A note is kept if at least one of these is true:'); ?></p>
				<ul class="offline-info-list">
					<li><?php echo t_h('offline.info.rule_note', [], 'You chose "Keep offline" in its menu'); ?></li>
					<li><?php echo t_h('offline.info.rule_folder', [], 'It is in a folder set to "Keep offline", or in one of its subfolders'); ?></li>
					<li><?php echo t_h('offline.info.rule_favorite', [], 'It is a favorite'); ?></li>
					<li><?php echo $offlineDays === 1
						? t_h('offline.info.rule_recent_one', [], 'It was modified in the last day (you can change the number of days in Settings > Offline notes)')
						: t_h('offline.info.rule_recent', ['days' => $offlineDays], 'It was modified in the last {{days}} days (you can change this number in Settings > Offline notes)'); ?></li>
				</ul>
				<p><?php echo t_h('offline.info.excluded', [], 'To stop keeping one of these notes, choose "Stop keeping offline" in its menu.'); ?></p>
				<p class="offline-info-heading"><?php echo t_h('offline.info.files_title', [], 'Pictures and files'); ?></p>
				<ul class="offline-info-list">
					<li><?php echo t_h('offline.info.files_pictures', [], 'The pictures shown in these notes are kept too'); ?></li>
					<li><?php echo t_h('offline.info.files_other', [], 'Other files (PDF, audio...) are kept only for favorites and for notes or folders set to "Keep offline"'); ?></li>
					<li><?php echo t_h('offline.info.files_size', ['size' => POZNOTE_OFFLINE_MAX_PICTURE_MB], 'A file larger than {{size}} MB is never kept'); ?></li>
				</ul>
				<p class="offline-info-heading"><?php echo t_h('offline.info.space_title', [], 'If there is too much to keep'); ?></p>
				<p class="offline-info-text"><?php echo t_h('offline.info.space', ['notes' => POZNOTE_OFFLINE_MAX_NOTES, 'text' => POZNOTE_OFFLINE_MAX_TEXT_MB, 'files' => POZNOTE_OFFLINE_MAX_PICTURES, 'total' => POZNOTE_OFFLINE_MAX_PICTURES_MB], 'Poznote keeps up to {{notes}} notes ({{text}} MB of text) and {{files}} files ({{total}} MB), or less if the browser is short of space. Favorites and "Keep offline" notes go first, then the most recently modified notes.'); ?></p>
			</div>
			<div class="modal-buttons">
				<button type="button" id="offlineInfoModalClose" class="btn-cancel"><?php echo t_h('common.close', [], 'Close'); ?></button>
			</div>
		</div>
	</div>

	<script src="<?php echo poznoteAsset('js/navigation.js'); ?>"></script>
	<script src="<?php echo poznoteAsset('js/icon-sidebar-toggle.js'); ?>"></script>
	<script src="<?php echo poznoteAsset('js/pwa-helpers.js'); ?>"></script>
	<?php // Brings this browser's copies up to date, after a change made here too (writes-only mode) ?>
	<script src="<?php echo poznoteAsset('js/offline-store.js'); ?>"></script>
	<script src="<?php echo poznoteAsset('js/offline-sync.js'); ?>" data-offline-mode="writes"></script>
	<?php // The reason filter: an icon button and its list of choices ?>
	<script src="<?php echo poznoteAsset('js/row-actions-menu.js'); ?>"></script>
	<script src="<?php echo poznoteAsset('js/select-menu.js'); ?>"></script>
	<script src="<?php echo poznoteAsset('js/offline-list.js'); ?>"></script>
	<script src="<?php echo poznoteAsset('js/search-toggle.js'); ?>"></script>
</body>
</html>
