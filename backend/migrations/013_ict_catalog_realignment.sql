-- 013: Real IT Service & Technical Catalogue realignment.
-- seed.js / seed-data.js only ever INSERT IGNORE catalog rows — it never
-- deactivates ones no longer in the CATEGORIES array — so the old ICT
-- category codes below (superseded by the real-catalogue categories added
-- via seed-data.js's updated CATEGORIES and re-run via `node seed.js`)
-- must be explicitly deactivated here, the same soft-delete convention
-- catalog.js already uses everywhere else. Non-ICT categories (OSPR/OSCM/
-- ESCD/EHRD) are untouched. No seeded ticket references any of the codes
-- below (confirmed by repo-wide grep before writing this migration) —
-- ERP_PR/ERP_ESS/HIS_PHARM/HIS_WARD/ESV_WEB_ERROR were remapped to their
-- new equivalents in seed-data.js's TICKETS array directly, not left
-- dangling.
SET NAMES utf8mb4;

UPDATE service_subcategories SET active = 0 WHERE category_code IN (
  'HIS_INSURANCE', 'HIS_LABRAD', 'HIS_DOC', 'HIS_REG',
  'ERP_CHANGE', 'ERP_VENDOR_SELF',
  'NET' /* old NET_VPN/NET_TEL subs, replaced by NET_LAN/NET_WAN */,
  'ESV_POLICY',
  'SYSAD_ACCESS'
);
UPDATE service_subcategories SET active = 0 WHERE code IN (
  'ERP_PR', 'ERP_ESS', 'ERP_PAY', 'ERP_BI',
  'HIS_PHARM', 'HIS_WARD', 'HIS_ORDER', 'HIS_REPORT', 'HIS_ACCESS',
  'HD_EMAIL',
  'NET_VPN', 'NET_TEL',
  'ESV_WEB_ERROR', 'ESV_WEB_CONTENT', 'ESV_WEB_ACCESS', 'ESV_FOOD'
);

UPDATE service_categories SET active = 0 WHERE code IN (
  'HIS_INSURANCE', 'HIS_LABRAD', 'HIS_DOC', 'HIS_REG',
  'ERP_CHANGE', 'ERP_VENDOR_SELF',
  'ESV_WEB', 'ESV_POLICY',
  'SYSAD_ACCESS'
);
