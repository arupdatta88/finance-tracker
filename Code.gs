/**
 * Household Budget - Google Drive storage (Google Apps Script).
 * All data lives in one file, household-budget-data.json, which is updated in place.
 *
 * 1. Change PASSPHRASE below (at least 12 characters). Keep the real one out of Git.
 * 2. Deploy > New deployment > Web app
 *      Execute as: Me
 *      Who has access: Anyone
 * 3. Copy the web app URL (ends in /exec) into the dashboard:
 *      Import & Backup > Connect Google Drive
 *
 * After editing this script later, keep the same URL with:
 *   Deploy > Manage deployments > Edit > Version: New version > Deploy
 */
const PASSPHRASE = 'CHANGE-ME';
const FILE_NAME = 'household-budget-data.json';

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const req = JSON.parse(e.postData.contents);
    if (PASSPHRASE === 'CHANGE-ME' || PASSPHRASE.length < 12) return reply({ ok: false, error: 'setup' });
    if (req.key !== PASSPHRASE) return reply({ ok: false, error: 'auth' });

    const file = dataFile();
    const stored = JSON.parse(file.getBlob().getDataAsString() || '{"rev":0,"data":null}');

    if (req.action === 'load') return reply({ ok: true, rev: stored.rev, data: stored.data });

    if (req.action === 'save') {
      if (!req.data || typeof req.data.months !== 'object') return reply({ ok: false, error: 'bad' });
      // Refuse to overwrite changes made from another PC.
      if (req.base !== stored.rev && stored.data) {
        return reply({ ok: false, error: 'conflict', rev: stored.rev, data: stored.data });
      }
      const rev = stored.rev + 1;
      file.setContent(JSON.stringify({ rev: rev, data: req.data }));
      return reply({ ok: true, rev: rev });
    }
    return reply({ ok: false, error: 'bad' });
  } catch (err) {
    return reply({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

/* The data file is remembered by id, so renaming or moving it in Drive is safe. */
function dataFile() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('FILE_ID');
  // If the file cannot be opened, fail loudly rather than start an empty one.
  if (id) return DriveApp.getFileById(id);
  const file = DriveApp.createFile(FILE_NAME, '', 'application/json');
  props.setProperty('FILE_ID', file.getId());
  return file;
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
