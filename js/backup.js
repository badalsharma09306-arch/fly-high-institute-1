/* ==========================================================================
   BACKUP & RESTORE MODULE
   Fly High Institute Management System
   ========================================================================== */

const backup = {
  autoBackupInterval: null,
  lastBackupTime: null,

  initAutoBackup() {
    // Run auto backup check every 3 minutes (180,000 ms)
    if (this.autoBackupInterval) clearInterval(this.autoBackupInterval);

    this.autoBackupInterval = setInterval(() => {
      const data = db.get();
      if (data && Object.keys(data).length > 0) {
        db.save();
        this.lastBackupTime = new Date().toLocaleTimeString();
        console.log(`[Auto-Backup] Database state snapshot saved to local storage at ${this.lastBackupTime}`);
        const indicator = document.getElementById('last-backup-timestamp');
        if (indicator) {
          indicator.textContent = `Auto-saved: ${this.lastBackupTime}`;
        }
      }
    }, 180000);

    // Also trigger initial save mark
    this.lastBackupTime = new Date().toLocaleTimeString();
  },

  exportJSON() {
    const data = db.get();
    if (!data || !data.students) {
      return utils.showToast('No database records available to export.', 'error');
    }

    try {
      const jsonStr = JSON.stringify(data, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      
      const dateStr = new Date().toISOString().split('T')[0];
      const a = document.createElement('a');
      a.href = url;
      a.download = `FlyHigh_Backup_${dateStr}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      utils.showToast(`Backup exported successfully (${Math.round(blob.size / 1024)} KB). Save this file safely!`, 'success');
    } catch (err) {
      console.error('[Backup] Export error:', err);
      utils.showToast('Failed to generate export file.', 'error');
    }
  },

  importJSON(inputEl) {
    const file = inputEl.files[0];
    if (!file) return;

    if (!file.name.endsWith('.json')) {
      inputEl.value = '';
      return utils.showToast('Please select a valid .json backup file.', 'error');
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(e.target.result);
        
        // Basic schema validation
        if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.students)) {
          inputEl.value = '';
          return utils.showToast('Corrupted or incompatible backup file structure.', 'error');
        }

        // Warn user before data overwrite
        utils.confirmDialog(
          'Confirm Data Restoration',
          `Warning: Importing this backup file (${file.name}) will OVERWRITE all existing students, fees, and attendance records currently stored in your browser. Do you want to continue?`,
          () => {
            db.data = parsed;
            db.save();
            inputEl.value = '';
            utils.showToast('Database restored successfully from backup!', 'success');
            if (typeof app !== 'undefined') {
              app.refreshCurrentView();
            }
          },
          () => {
            inputEl.value = '';
          }
        );
      } catch (err) {
        console.error('[Backup] Import parse error:', err);
        inputEl.value = '';
        utils.showToast('Failed to parse JSON file.', 'error');
      }
    };

    reader.readAsText(file);
  },

  restoreFactory() {
    utils.confirmDialog(
      '🚨 Factory Reset Confirmation',
      'WARNING: This will permanently wipe all current modifications, new admissions, and payment records from local storage and restore the factory default seed database. Are you absolutely certain?',
      async () => {
        await db.resetToSeed();
        utils.showToast('Database reset to factory defaults.', 'info');
        if (typeof app !== 'undefined') {
          app.navigateTo('dashboard');
        }
      }
    );
  }
};
