import React, { useState, useEffect, useMemo, useRef } from 'react';
import GovShell from './GovShell';
import HotspotMap from '../components/HotspotMap';
import PerformanceTracker from '../components/PerformanceTracker';
import ActionCenter from '../components/ActionCenter';
import SLABacktestProof from '../components/SLABacktestProof';
import EvidenceCard from '../components/EvidenceCard';
import ComplaintReceiptModal from '../components/ComplaintReceiptModal';
import OfficerAccountModal from '../components/OfficerAccountModal';
import LocationDetailsModal from '../components/LocationDetailsModal';
import { useUi } from '../context/UiContext';
import {
  fetchLiveGrievances, fetchGrievanceById, fetchComplaintTimeline, updateGrievanceStatus,
  assignGrievance, addTimelineMilestone, createInfoRequest, fetchInfoRequests,
  fetchClusterReport, fetchClusterMembers, downloadWeeklyReport, downloadAllDepartmentsWeeklyReport,
  downloadAuditLogExport, confirmIncidentGroup, releaseFlaggedGrievance, executeActions, fetchAuditLogs,
  fetchNotifications, fetchSLARisk, fetchSLAPreMortem,
  fetchAdminOfficers, createOfficerAccount, updateOfficerAccount, resetOfficerPassword, toggleOfficerStatus
} from '../api';
import { readAfterFixPhoto } from '../utils/afterFixPhoto';
import {
  getDeadlineMetrics, getDeadlinePhrase, getDeadlineColorClass, getPlainStatusLabel,
  getStatusColorClass, isTicketResolved, isAwaitingConfirmation
} from './ui2Helpers';

const OFFICER_NAV = [
  { id: 'home', label: 'Home' },
  { id: 'complaints', label: 'Complaints' },
  { id: 'groups', label: 'Duplicate Groups' },
  { id: 'officers', label: 'Officers' },
  { id: 'map', label: 'Map' },
  {
    id: 'reports-menu',
    label: 'Reports',
    children: [
      { id: 'reports', label: 'Weekly report' },
      { id: 'actions', label: 'Action Center' },
      { id: 'backtest', label: 'Prediction Accuracy Report' },
      { id: 'audit', label: 'Audit entries' },
    ],
  },
  { id: 'performance', label: 'Performance' },
  { id: 'alerts', label: 'Alerts' },
];

const COPY = {
  en: {
    atAGlance: 'Complaints at a glance',
    supervisorGlance: 'District Supervisor Overview (All Departments)',
    supervisorBadge: 'Supervisor · All Departments',
    supervisorDesc: 'Cross-department summary, officer accounts, and consolidated district reports.',
    deptOverviewTitle: 'Department-wise overview',
    deptOverviewEmpty: 'No complaints recorded yet.',
    deptFilterLbl: 'Department',
    allDeptsOption: 'All departments',
    unassignedDept: 'Unassigned',
    quickReportsTitle: 'Reports and oversight',
    quickWeeklyBtn: 'Download all-departments PDF',
    quickReportsBtn: 'Open Reports',
    quickPerfBtn: 'View Performance',
    quickAuditBtn: 'Audit entries',
    quickOfficersBtn: 'Manage Officers',
    openCol: 'Open',
    overdueCol: 'Overdue',
    resolvedCol: 'Resolved',
    categoryCol: 'Category',
    countCol: 'Count',
    totalComplaints: 'Total complaints',
    open: 'Open',
    dueSoon: 'Due soon',
    overdue: 'Overdue',
    needsReview: 'Needs review',
    resolved: 'Resolved',
    awaitingCitizen: 'Awaiting citizen',
    complaintsTitle: 'Complaints',
    searchLabel: 'Search complaints',
    searchPlaceholder: 'Complaint number, subject, taluka, or category',
    showLabel: 'Show',
    all: 'All',
    noMatch: 'No complaints match this filter.',
    numberCol: 'Number',
    summaryCol: 'Summary',
    deptCol: 'Department',
    locCol: 'Location',
    deadlineCol: 'Deadline',
    statusCol: 'Status',
    actionCol: 'Action',
    viewDetail: 'View in detail',
    hidden: '[Hidden]',
    backToComplaints: '← Back to Complaints',
    retry: 'Retry',
    loadingDetail: 'Loading complete complaint details...',
    protectedBanner: 'Identity hidden — human decision required. Citizen identity, exact locality, GPS, and photos remain masked.',
    reviewBanner: 'Human review required — check policy gate reason below before closing or escalating.',
    citizenLbl: 'Citizen',
    contactLbl: 'Contact',
    priorityLbl: 'Priority & Repeat Count',
    aiConfLbl: 'AI Confidence',
    policyReasonLbl: 'Policy Gate / Flag Reason',
    groupLbl: 'Incident Group',
    locationLbl: 'Location',
    originalLbl: 'Original complaint',
    translationLbl: 'English summary / translation',
    aiTranslatedBadge: 'AI-translated',
    photoLbl: 'Attached evidence',
    openPdf: 'Open attached PDF',
    slaRiskLbl: 'SLA Risk & Pre-Mortem',
    checkPreMortem: 'Run SLA Pre-Mortem Check',
    checkingPreMortem: 'Analyzing risk...',
    infoRequestsTitle: 'Citizen Information Requests',
    noInfoRequests: 'No information requests sent for this ticket.',
    takeActionTitle: 'Take action',
    actionLabel: 'Action',
    actResolve: 'Mark as fixed (Proposed Resolved)',
    actProgress: 'Mark In progress',
    actNote: 'Add update note',
    actInfo: 'Request more information from citizen',
    actReassign: 'Reassign department',
    actConfirmGroup: 'Confirm duplicate group',
    actReleaseSpam: 'Release flagged complaint',
    actRejectSpam: 'Reject as spam / invalid',
    actExecute: 'Execute autonomous actions',
    actReopen: 'Reopen complaint',
    infoTypeLabel: 'Information type needed',
    infoTypes: {
      LOCATION_TEXT: 'Exact landmark / address text',
      DETAILS: 'Additional written details',
      GPS: 'Live GPS coordinates',
      PHOTO: 'Site photo / document',
    },
    infoProtectedHint: 'GPS and photo requests are disabled on identity-protected complaints.',
    newDeptLabel: 'New department',
    selectDept: 'Select department',
    noteLabel: 'Note / Reason',
    noteOptionalHint: 'Optional for one-click actions; required for resolve, note, info request, or reassign.',
    afterFixPhotoLabel: 'Optional after-fix verification photo (image <= 6 MB)',
    afterFixAttached: 'Photo attached:',
    removePhoto: 'Remove',
    saving: 'Saving...',
    submitAction: 'Submit action',
    receiptBtn: 'Receipt (QR & PDF)',
    mapBtn: 'Map & GPS',
    timelineTitle: 'Timeline',
    noTimeline: 'No updates recorded yet.',
    dateCol: 'Date',
    eventCol: 'Event',
    byCol: 'By',
    dupTitle: 'Duplicate Groups',
    noDups: 'No duplicate groups found.',
    groupIdCol: 'Group ID',
    reportsCol: 'Reports',
    inspectMembers: 'Inspect members',
    hideMembers: 'Hide members',
    loadingMembers: 'Loading group members...',
    confirmGroupBtn: 'Confirm Group',
    mapTitle: 'Hotspot Map',
    actionCenterTitle: 'Action Center',
    backtestTitle: 'Prediction Accuracy Report',
    auditTitle: 'Audit entries',
    auditSearchPh: 'Filter by ticket ID, actor, or action...',
    allActors: 'All Actors',
    officersActor: 'Human Officers',
    systemActor: 'Automated / AI',
    citizenActor: 'Citizens',
    refresh: 'Refresh',
    exportCsv: 'Export CSV',
    exportPdf: 'Export PDF',
    officersTitle: 'Department Officers',
    fullNameReq: 'Full name *',
    deptReq: 'Department *',
    usernameLbl: 'Username',
    phoneLbl: 'Phone',
    phonePh: '10-digit mobile (optional)',
    tempPwReq: 'Temporary password *',
    addOfficerBtn: 'Add officer',
    officerCreated: 'Officer account created. Temporary password must be changed on next login.',
    officerUpdated: 'Officer account updated.',
    pwResetDone: 'Temporary password set. Officer must change password on next login.',
    nameCol: 'Name',
    active: 'Active',
    disabled: 'Disabled',
    editBtn: 'Edit',
    resetPwBtn: 'Reset Password',
    disableBtn: 'Disable',
    enableBtn: 'Enable',
    editOfficerTitle: 'Edit Officer',
    cancel: 'Cancel',
    saveChanges: 'Save Changes',
    resetPwTitle: 'Reset Officer Password',
    newPwLabel: 'New Password (min 6 characters)',
    newPwMinErr: 'New password must be at least 6 characters.',
    actorCol: 'Actor',
    ticketCol: 'Ticket',
    detailsCol: 'Details',
    alertsTitle: 'Alerts & Messages',
    noAlerts: 'No new alerts right now.',
    unreadBadge: (n) => `${n} unread`,
    newBadge: 'New',
    readBadge: 'Read',
    markReadBtn: 'Mark as read',
    markAllReadBtn: 'Mark all as read',
    viewAllAlertsBtn: 'View all alerts',
    openComplaintBtn: 'Open complaint',
    newComplaintTitle: 'New complaint arrived',
    newComplaintMsg: (gid, cat) => (cat ? `${gid} (${cat}) assigned to your queue.` : `${gid} arrived in your queue.`),
    latestAlertLabel: 'Latest unread:',
    closePanelBtn: 'Close alerts',
    toggleAlertsAria: (n) => (n > 0 ? `Alerts, ${n} unread` : 'Alerts, no unread messages'),
    citizenReplyTitle: 'Citizen replied to information request',
    citizenEditTitle: 'Citizen edited complaint report',
    citizenUpdateTitle: 'Citizen updated grievance',
    reportsTitle: 'Reports',
    reportsDescOfficer: 'Download the weekly department & district grievance summary PDF.',
    reportsDescSup: 'Download the all-departments consolidated district weekly PDF report.',
    downloadWeeklyPdf: 'Download weekly PDF report',
    downloadingPdf: 'Generating PDF...',
    performanceTitle: 'Performance',
    errNoteReq: 'Please enter a note or reason before submitting.',
    errDeptReq: 'Please choose a department to reassign.',
    errLoad: 'Unable to load complaints.',
    errDetail: 'Unable to open grievance details.',
    errSave: 'Unable to save action.',
    savedResolve: (gid) => `Resolution proposed for ${gid} (awaiting citizen confirmation).`,
    savedProgress: (gid) => `${gid} marked In progress.`,
    savedReassign: (gid) => `${gid} reassigned.`,
    savedNote: (gid) => `Update note added to ${gid}.`,
    savedInfo: (gid) => `Information request sent to citizen on ${gid}.`,
    savedReopen: (gid) => `${gid} reopened.`,
    savedGroup: (target, gid) => `Duplicate group ${target} confirmed for ${gid}.`,
    savedRelease: (gid) => `${gid} released from review hold.`,
    savedReject: (gid) => `${gid} marked Rejected - Spam.`,
    savedExecute: (gid) => `Autonomous actions executed for ${gid}.`,
  },
  mr: {
    atAGlance: 'तक्रारींचा गोषवारा',
    supervisorGlance: 'जिल्हा पर्यवेक्षक आढावा (सर्व विभाग)',
    supervisorBadge: 'पर्यवेक्षक · सर्व विभाग',
    supervisorDesc: 'सर्व विभागांचा एकत्रित आढावा, अधिकारी व्यवस्थापन आणि जिल्हा अहवाल.',
    deptOverviewTitle: 'विभागनिहाय आढावा',
    deptOverviewEmpty: 'अद्याप कोणतीही तक्रार नोंदवलेली नाही.',
    deptFilterLbl: 'विभाग',
    allDeptsOption: 'सर्व विभाग',
    unassignedDept: 'विभाग न नेमलेला',
    quickReportsTitle: 'अहवाल आणि देखरेख',
    quickWeeklyBtn: 'सर्व विभागांची साप्ताहिक PDF डाउनलोड करा',
    quickReportsBtn: 'अहवाल उघडा',
    quickPerfBtn: 'कामगिरी पहा',
    quickAuditBtn: 'ऑडिट नोंदी',
    quickOfficersBtn: 'अधिकारी व्यवस्थापन',
    openCol: 'प्रलंबित',
    overdueCol: 'मुदतबाह्य',
    resolvedCol: 'निराकरण पूर्ण',
    categoryCol: 'प्रवर्ग',
    countCol: 'संख्या',
    totalComplaints: 'एकूण तक्रारी',
    open: 'प्रलंबित / सुरू',
    dueSoon: 'लवकरच मुदत संपणाऱ्या',
    overdue: 'मुदतबाह्य',
    needsReview: 'मानवी तपासणी आवश्यक',
    resolved: 'निराकरण पूर्ण',
    awaitingCitizen: 'नागरिक उत्तराची प्रतीक्षा',
    complaintsTitle: 'तक्रारी',
    searchLabel: 'तक्रारी शोधा',
    searchPlaceholder: 'तक्रार क्रमांक, विषय, तालुका किंवा प्रवर्ग',
    showLabel: 'फिल्टर',
    all: 'सर्व',
    noMatch: 'या फिल्टरनुसार कोणतीही तक्रार नाही.',
    numberCol: 'क्रमांक',
    summaryCol: 'सारांश',
    deptCol: 'विभाग',
    locCol: 'ठिकाण',
    deadlineCol: 'मुदत',
    statusCol: 'स्थिती',
    actionCol: 'कृती',
    viewDetail: 'सविस्तर पहा',
    hidden: '[गोपनीय]',
    backToComplaints: '← तक्रारीकडे परत जा',
    retry: 'पुन्हा प्रयत्न करा',
    loadingDetail: 'तक्रारीची संपूर्ण माहिती लोड होत आहे...',
    protectedBanner: 'ओळख लपवलेली — मानवी निर्णय आवश्यक. नागरिकाचे नाव, संपर्क, नेमके ठिकाण, GPS आणि फोटो गोपनीय आहेत.',
    reviewBanner: 'मानवी पडताळणी आवश्यक — बंद करण्यापूर्वी खालील धोरण तपासणी कारण पहा.',
    citizenLbl: 'नागरिक',
    contactLbl: 'संपर्क',
    priorityLbl: 'प्राधान्य व पुनरावृत्ती तारे',
    aiConfLbl: 'AI विश्वासार्हता',
    policyReasonLbl: 'धोरण तपासणी कारण',
    groupLbl: 'घटना गट',
    locationLbl: 'ठिकाण',
    originalLbl: 'मूळ तक्रार',
    translationLbl: 'इंग्रजी सारांश / भाषांतर',
    aiTranslatedBadge: 'AI-अनुवादित',
    photoLbl: 'जोडलेला पुरावा',
    openPdf: 'जोडलेली PDF पहा',
    slaRiskLbl: 'मुदत धोका आणि पूर्व-विश्लेषण',
    checkPreMortem: 'SLA पूर्व-धोका तपासा',
    checkingPreMortem: 'तपासणी सुरू...',
    infoRequestsTitle: 'नागरिकांना केलेली माहिती विनंती',
    noInfoRequests: 'या तक्रारीसाठी कोणतीही अतिरिक्त माहिती मागवलेली नाही.',
    takeActionTitle: 'कारवाई करा',
    actionLabel: 'कृती निवडा',
    actResolve: 'दुरुस्त झाले म्हणून नोंदवा (पुष्टी प्रतीक्षेत)',
    actProgress: 'काम सुरू म्हणून नोंदवा',
    actNote: 'प्रगती टीप जोडा',
    actInfo: 'नागरिकाकडे अधिक माहिती मागा',
    actReassign: 'विभाग बदला',
    actConfirmGroup: 'दुबार गट निश्चित करा',
    actReleaseSpam: 'तपासणीतून तक्रार मुक्त करा',
    actRejectSpam: 'स्पॅम / अवैध म्हणून नाकारा',
    actExecute: 'स्वयंचलित कार्यवाही चालवा',
    actReopen: 'तक्रार पुन्हा उघडा',
    infoTypeLabel: 'हवी असलेली माहिती',
    infoTypes: {
      LOCATION_TEXT: 'नेमका परिसर / खूण मजकूर',
      DETAILS: 'अतिरिक्त लेखी तपशील',
      GPS: 'थेट GPS स्थान',
      PHOTO: 'जागेचा फोटो / दस्तऐवज',
    },
    infoProtectedHint: 'ओळख-संरक्षित तक्रारींवर GPS आणि फोटो मागवता येत नाहीत.',
    newDeptLabel: 'नवीन विभाग',
    selectDept: 'विभाग निवडा',
    noteLabel: 'टीप / कारण',
    noteOptionalHint: 'एक-क्लिक कृतीसाठी ऐच्छिक; निराकरण, टीप, माहिती विनंती किंवा विभाग बदलासाठी आवश्यक.',
    afterFixPhotoLabel: 'दुरुस्तीनंतरचा पडताळणी फोटो (ऐच्छिक, <= 6 MB)',
    afterFixAttached: 'फोटो जोडला:',
    removePhoto: 'काढा',
    saving: 'जतन करत आहे...',
    submitAction: 'कृती सबमिट करा',
    receiptBtn: 'पावती (QR व PDF)',
    mapBtn: 'नकाशा व GPS',
    timelineTitle: 'प्रगती कालक्रम',
    noTimeline: 'अद्याप कोणत्याही नोंदी नाहीत.',
    dateCol: 'दिनांक',
    eventCol: 'घटना',
    byCol: 'नोंदवणारा',
    dupTitle: 'दुबार तक्रारींचे गट',
    noDups: 'कोणतेही दुबार गट आढळले नाहीत.',
    groupIdCol: 'गट क्रमांक',
    reportsCol: 'तक्रारी',
    inspectMembers: 'सदस्य पहा',
    hideMembers: 'सदस्य लपवा',
    loadingMembers: 'गटातील तक्रारी लोड होत आहेत...',
    confirmGroupBtn: 'गट निश्चित करा',
    mapTitle: 'हॉटस्पॉट नकाशा',
    actionCenterTitle: 'कृती केंद्र',
    backtestTitle: 'अंदाज अचूकता अहवाल',
    auditTitle: 'ऑडिट नोंदी',
    auditSearchPh: 'तक्रार ID, वापरकर्ता किंवा कृती शोधा...',
    allActors: 'सर्व घटक',
    officersActor: 'अधिकारी',
    systemActor: 'स्वयंचलित / AI',
    citizenActor: 'नागरिक',
    refresh: 'ताजे करा',
    exportCsv: 'CSV डाउनलोड',
    exportPdf: 'PDF डाउनलोड',
    officersTitle: 'विभाग अधिकारी व्यवस्थापन',
    fullNameReq: 'पूर्ण नाव *',
    deptReq: 'विभाग *',
    usernameLbl: 'युझरनेम',
    phoneLbl: 'फोन क्रमांक',
    phonePh: '१० अंकी मोबाईल (ऐच्छिक)',
    tempPwReq: 'तात्पुरता पासवर्ड *',
    addOfficerBtn: 'अधिकारी जोडा',
    officerCreated: 'अधिकारी खाते तयार झाले. पुढील लॉगिनला पासवर्ड बदलणे आवश्यक राहील.',
    officerUpdated: 'अधिकाऱ्याची माहिती अद्ययावत झाली.',
    pwResetDone: 'तात्पुरता पासवर्ड सेट केला. पुढील लॉगिनला अधिकाऱ्याने पासवर्ड बदलणे आवश्यक राहील.',
    nameCol: 'नाव',
    active: 'सक्रिय',
    disabled: 'निष्क्रिय',
    editBtn: 'संपादन',
    resetPwBtn: 'पासवर्ड बदला',
    disableBtn: 'निष्क्रिय करा',
    enableBtn: 'सक्रिय करा',
    editOfficerTitle: 'अधिकारी माहिती संपादन',
    cancel: 'रद्द करा',
    saveChanges: 'बदल जतन करा',
    resetPwTitle: 'अधिकारी पासवर्ड रीसेट',
    newPwLabel: 'नवीन पासवर्ड (किमान ६ अक्षरे)',
    newPwMinErr: 'नवीन पासवर्ड किमान ६ अक्षरांचा असावा.',
    actorCol: 'घटक',
    ticketCol: 'तक्रार',
    detailsCol: 'तपशील',
    alertsTitle: 'सूचना व संदेश',
    noAlerts: 'सध्या नवीन सूचना नाहीत.',
    unreadBadge: (n) => `${n} न वाचलेल्या`,
    newBadge: 'नवीन',
    readBadge: 'वाचलेले',
    markReadBtn: 'वाचले म्हणून चिन्हांकित करा',
    markAllReadBtn: 'सर्व वाचले म्हणून चिन्हांकित करा',
    viewAllAlertsBtn: 'सर्व सूचना पहा',
    openComplaintBtn: 'तक्रार उघडा',
    newComplaintTitle: 'नवीन तक्रार आली आहे',
    newComplaintMsg: (gid, cat) => (cat ? `${gid} (${cat}) तुमच्या यादीत जोडली गेली.` : `${gid} तुमच्या यादीत आली आहे.`),
    latestAlertLabel: 'नवीनतम न वाचलेली:',
    closePanelBtn: 'सूचना बंद करा',
    toggleAlertsAria: (n) => (n > 0 ? `सूचना, ${n} न वाचलेल्या` : 'सूचना, न वाचलेले संदेश नाहीत'),
    citizenReplyTitle: 'नागरिकाने माहिती विनंतीला उत्तर दिले',
    citizenEditTitle: 'नागरिकाने तक्रारीत बदल केले',
    citizenUpdateTitle: 'नागरिकाने तक्रार अद्ययावत केली',
    reportsTitle: 'अहवाल',
    reportsDescOfficer: 'विभाग व जिल्ह्याचा साप्ताहिक PDF अहवाल डाउनलोड करा.',
    reportsDescSup: 'सर्व विभागांचा एकत्रित साप्ताहिक जिल्हा PDF अहवाल डाउनलोड करा.',
    downloadWeeklyPdf: 'साप्ताहिक PDF अहवाल डाउनलोड करा',
    downloadingPdf: 'PDF तयार होत आहे...',
    performanceTitle: 'कामगिरी',
    errNoteReq: 'सबमिट करण्यापूर्वी टीप किंवा कारण लिहा.',
    errDeptReq: 'बदलीसाठी कृपया विभाग निवडा.',
    errLoad: 'तक्रारी लोड करता आल्या नाहीत.',
    errDetail: 'तक्रारीचा तपशील उघडता आला नाही.',
    errSave: 'कृती जतन करता आली नाही.',
    savedResolve: (gid) => `${gid} दुरुस्त म्हणून नोंदवले (नागरिक पुष्टी प्रतीक्षेत).`,
    savedProgress: (gid) => `${gid} "काम सुरू" म्हणून नोंदवले.`,
    savedReassign: (gid) => `${gid} दुसऱ्या विभागाकडे पाठवले.`,
    savedNote: (gid) => `${gid} वर प्रगती टीप जोडली.`,
    savedInfo: (gid) => `${gid} वर नागरिकाला माहिती विनंती पाठवली.`,
    savedReopen: (gid) => `${gid} पुन्हा उघडली.`,
    savedGroup: (target, gid) => `${gid} साठी दुबार गट ${target} निश्चित केला.`,
    savedRelease: (gid) => `${gid} तपासणी रोखण्यातून मुक्त केले.`,
    savedReject: (gid) => `${gid} स्पॅम म्हणून नाकारले.`,
    savedExecute: (gid) => `${gid} साठी स्वयंचलित कार्यवाही पूर्ण झाली.`,
  },
  hi: {
    atAGlance: 'शिकायतों का संक्षिप्त विवरण',
    supervisorGlance: 'जिला पर्यवेक्षक समीक्षा (सभी विभाग)',
    supervisorBadge: 'पर्यवेक्षक · सभी विभाग',
    supervisorDesc: 'सभी विभागों की समेकित समीक्षा, अधिकारी प्रबंधन और जिला रिपोर्ट।',
    deptOverviewTitle: 'विभाग-वार समीक्षा',
    deptOverviewEmpty: 'अभी कोई शिकायत दर्ज नहीं है।',
    deptFilterLbl: 'विभाग',
    allDeptsOption: 'सभी विभाग',
    unassignedDept: 'बिना विभाग आवंटित',
    quickReportsTitle: 'रिपोर्ट और निगरानी',
    quickWeeklyBtn: 'सभी विभागों की साप्ताहिक PDF डाउनलोड करें',
    quickReportsBtn: 'रिपोर्ट खोलें',
    quickPerfBtn: 'प्रदर्शन देखें',
    quickAuditBtn: 'ऑडिट प्रविष्टियाँ',
    quickOfficersBtn: 'अधिकारी प्रबंधन',
    openCol: 'सक्रिय',
    overdueCol: 'अतिदेय',
    resolvedCol: 'निस्तारित',
    categoryCol: 'श्रेणी',
    countCol: 'संख्या',
    totalComplaints: 'कुल शिकायतें',
    open: 'सक्रिय / खुली',
    dueSoon: 'जल्द समय-सीमा समाप्त',
    overdue: 'अतिदेय (विलंबित)',
    needsReview: 'समीक्षा आवश्यक',
    resolved: 'निस्तारित',
    awaitingCitizen: 'नागरिक उत्तर प्रतीक्षारत',
    complaintsTitle: 'शिकायतें',
    searchLabel: 'शिकायतें खोजें',
    searchPlaceholder: 'शिकायत संख्या, विषय, तालुका या श्रेणी',
    showLabel: 'दिखाएँ',
    all: 'सभी',
    noMatch: 'इस फ़िल्टर से कोई शिकायत नहीं मिली।',
    numberCol: 'संख्या',
    summaryCol: 'सारांश',
    deptCol: 'विभाग',
    locCol: 'स्थान',
    deadlineCol: 'समय-सीमा',
    statusCol: 'स्थिति',
    actionCol: 'कार्रवाई',
    viewDetail: 'विस्तार से देखें',
    hidden: '[गोपनीय]',
    backToComplaints: '← शिकायतों पर वापस जाएँ',
    retry: 'पुनः प्रयास करें',
    loadingDetail: 'शिकायत का पूरा विवरण लोड हो रहा है...',
    protectedBanner: 'पहचान गोपनीय — मानवीय निर्णय आवश्यक। नागरिक का नाम, संपर्क, सटीक स्थान, GPS और फ़ोटो सुरक्षित हैं।',
    reviewBanner: 'मानवीय समीक्षा आवश्यक — बंद करने से पहले नीचे दिया गया नीति कारण जांचें।',
    citizenLbl: 'नागरिक',
    contactLbl: 'संपर्क',
    priorityLbl: 'प्राथमिकता और पुनरावृत्ति सितारे',
    aiConfLbl: 'AI विश्वास स्कोर',
    policyReasonLbl: 'नीति जांच कारण',
    groupLbl: 'समान घटना समूह',
    locationLbl: 'स्थान',
    originalLbl: 'मूल शिकायत',
    translationLbl: 'अंग्रेज़ी सारांश / अनुवाद',
    aiTranslatedBadge: 'AI-अनुवादित',
    photoLbl: 'संलग्न प्रमाण',
    openPdf: 'संलग्न PDF खोलें',
    slaRiskLbl: 'SLA जोखिम और पूर्व-विश्लेषण',
    checkPreMortem: 'SLA पूर्व-जोखिम जांचें',
    checkingPreMortem: 'जोखिम जांचा जा रहा है...',
    infoRequestsTitle: 'नागरिक से माँगी गई जानकारी',
    noInfoRequests: 'इस शिकायत के लिए अभी कोई जानकारी नहीं माँगी गई है।',
    takeActionTitle: 'कार्रवाई करें',
    actionLabel: 'कार्रवाई चुनें',
    actResolve: 'ठीक घोषित करें (नागरिक पुष्टि लंबित)',
    actProgress: 'प्रगति पर चिह्नित करें',
    actNote: 'अपडेट नोट जोड़ें',
    actInfo: 'नागरिक से अधिक जानकारी माँगें',
    actReassign: 'विभाग बदलें',
    actConfirmGroup: 'डुप्लिकेट समूह की पुष्टि करें',
    actReleaseSpam: 'समीक्षा रोक से शिकायत मुक्त करें',
    actRejectSpam: 'स्पैम / अमान्य के रूप में अस्वीकार करें',
    actExecute: 'स्वचालित कार्रवाई चलाएँ',
    actReopen: 'शिकायत पुनः खोलें',
    infoTypeLabel: 'आवश्यक जानकारी का प्रकार',
    infoTypes: {
      LOCATION_TEXT: 'सटीक स्थान / पहचान विवरण',
      DETAILS: 'अतिरिक्त लिखित विवरण',
      GPS: 'लाइव GPS निर्देशांक',
      PHOTO: 'स्थल की फ़ोटो / दस्तावेज़',
    },
    infoProtectedHint: 'गोपनीय पहचान वाली शिकायतों पर GPS और फ़ोटो नहीं माँगे जा सकते।',
    newDeptLabel: 'नया विभाग',
    selectDept: 'विभाग चुनें',
    noteLabel: 'नोट / कारण',
    noteOptionalHint: 'एक-क्लिक कार्रवाई के लिए वैकल्पिक; समाधान, नोट, जानकारी अनुरोध या विभाग बदलाव के लिए आवश्यक।',
    afterFixPhotoLabel: 'सुधार के बाद की पुष्टि फ़ोटो (वैकल्पिक, <= 6 MB)',
    afterFixAttached: 'फ़ोटो संलग्न:',
    removePhoto: 'हटाएँ',
    saving: 'सहेजा जा रहा है...',
    submitAction: 'कार्रवाई सबमिट करें',
    receiptBtn: 'रसीद (QR व PDF)',
    mapBtn: 'मानचित्र व GPS',
    timelineTitle: 'प्रगति टाइमलाइन',
    noTimeline: 'अभी तक कोई अपडेट दर्ज नहीं है।',
    dateCol: 'दिनांक',
    eventCol: 'घटना',
    byCol: 'द्वारा',
    dupTitle: 'डुप्लिकेट समूह',
    noDups: 'कोई डुप्लिकेट समूह नहीं मिला।',
    groupIdCol: 'समूह ID',
    reportsCol: 'रिपोर्ट',
    inspectMembers: 'सदस्य देखें',
    hideMembers: 'सदस्य छुपाएँ',
    loadingMembers: 'समूह के सदस्य लोड हो रहे हैं...',
    confirmGroupBtn: 'समूह की पुष्टि करें',
    mapTitle: 'हॉटस्पॉट मानचित्र',
    actionCenterTitle: 'कार्रवाई केंद्र',
    backtestTitle: 'पूर्वानुमान सटीकता रिपोर्ट',
    auditTitle: 'ऑडिट प्रविष्टियां',
    auditSearchPh: 'शिकायत ID, अभिनेता या कार्रवाई से खोजें...',
    allActors: 'सभी',
    officersActor: 'अधिकारी',
    systemActor: 'स्वचालित / AI',
    citizenActor: 'नागरिक',
    refresh: 'रीफ़्रेश करें',
    exportCsv: 'CSV डाउनलोड',
    exportPdf: 'PDF डाउनलोड',
    officersTitle: 'विभाग अधिकारी प्रबंधन',
    fullNameReq: 'पूरा नाम *',
    deptReq: 'विभाग *',
    usernameLbl: 'यूज़रनेम',
    phoneLbl: 'फ़ोन नंबर',
    phonePh: '10 अंकों का मोबाइल (वैकल्पिक)',
    tempPwReq: 'अस्थायी पासवर्ड *',
    addOfficerBtn: 'अधिकारी जोड़ें',
    officerCreated: 'अधिकारी खाता बनाया गया। अगले लॉगिन पर अस्थायी पासवर्ड बदलना होगा।',
    officerUpdated: 'अधिकारी विवरण अपडेट हो गया।',
    pwResetDone: 'अस्थायी पासवर्ड सेट किया गया। अगले लॉगिन पर अधिकारी को पासवर्ड बदलना होगा।',
    nameCol: 'नाम',
    active: 'सक्रिय',
    disabled: 'निष्क्रिय',
    editBtn: 'संपादित करें',
    resetPwBtn: 'पासवर्ड रीसेट',
    disableBtn: 'निष्क्रिय करें',
    enableBtn: 'सक्रिय करें',
    editOfficerTitle: 'अधिकारी विवरण संपादित करें',
    cancel: 'रद्द करें',
    saveChanges: 'बदलाव सहेजें',
    resetPwTitle: 'अधिकारी पासवर्ड रीसेट करें',
    newPwLabel: 'नया पासवर्ड (न्यूनतम 6 अक्षर)',
    newPwMinErr: 'नया पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।',
    actorCol: 'कर्ता',
    ticketCol: 'शिकायत',
    detailsCol: 'विवरण',
    alertsTitle: 'अलर्ट और संदेश',
    noAlerts: 'अभी कोई नया अलर्ट नहीं है।',
    unreadBadge: (n) => `${n} अपठित`,
    newBadge: 'नया',
    readBadge: 'पठित',
    markReadBtn: 'पढ़ा हुआ चिह्नित करें',
    markAllReadBtn: 'सभी को पढ़ा हुआ चिह्नित करें',
    viewAllAlertsBtn: 'सभी अलर्ट देखें',
    openComplaintBtn: 'शिकायत खोलें',
    newComplaintTitle: 'नई शिकायत आई है',
    newComplaintMsg: (gid, cat) => (cat ? `${gid} (${cat}) आपकी सूची में जोड़ी गई।` : `${gid} आपकी सूची में आई है।`),
    latestAlertLabel: 'नवीनतम अपठित:',
    closePanelBtn: 'अलर्ट बंद करें',
    toggleAlertsAria: (n) => (n > 0 ? `अलर्ट, ${n} अपठित` : 'अलर्ट, कोई अपठित संदेश नहीं'),
    citizenReplyTitle: 'नागरिक ने जानकारी अनुरोध का उत्तर दिया',
    citizenEditTitle: 'नागरिक ने शिकायत रिपोर्ट संपादित की',
    citizenUpdateTitle: 'नागरिक ने शिकायत अपडेट की',
    reportsTitle: 'रिपोर्ट',
    reportsDescOfficer: 'साप्ताहिक जिला एवं विभाग शिकायत सारांश PDF डाउनलोड करें।',
    reportsDescSup: 'सभी विभागों की समेकित साप्ताहिक जिला PDF रिपोर्ट डाउनलोड करें।',
    downloadWeeklyPdf: 'साप्ताहिक PDF रिपोर्ट डाउनलोड करें',
    downloadingPdf: 'PDF बन रही है...',
    performanceTitle: 'प्रदर्शन',
    errNoteReq: 'सबमिट करने से पहले कृपया नोट या कारण दर्ज करें।',
    errDeptReq: 'कृपया विभाग बदलते समय नया विभाग चुनें।',
    errLoad: 'शिकायतें लोड नहीं हो सकीं।',
    errDetail: 'शिकायत का विवरण नहीं खुल सका।',
    errSave: 'कार्रवाई सहेजी नहीं जा सकी।',
    savedResolve: (gid) => `${gid} को ठीक घोषित किया गया (नागरिक पुष्टि लंबित)।`,
    savedProgress: (gid) => `${gid} को प्रगति पर चिह्नित किया गया।`,
    savedReassign: (gid) => `${gid} को दूसरे विभाग में स्थानांतरित किया गया।`,
    savedNote: (gid) => `${gid} में अपडेट नोट जोड़ा गया।`,
    savedInfo: (gid) => `${gid} पर नागरिक को जानकारी अनुरोध भेजा गया।`,
    savedReopen: (gid) => `${gid} पुनः खोली गई।`,
    savedGroup: (target, gid) => `${gid} के लिए समूह ${target} की पुष्टि हो गई।`,
    savedRelease: (gid) => `${gid} को समीक्षा रोक से मुक्त किया गया।`,
    savedReject: (gid) => `${gid} को स्पैम के रूप में अस्वीकार किया गया।`,
    savedExecute: (gid) => `${gid} के लिए स्वचालित कार्रवाइयाँ पूरी हुईं।`,
  },
};

export default function OfficerApp2({ currentUser, departments = [], onLogout }) {
  const { lang, notify, confirmAction } = useUi();
  const c = COPY[lang] || COPY.en;
  const isSupervisor = currentUser?.role === 'supervisor';

  const navItems = useMemo(
    () =>
      OFFICER_NAV.filter((item) => {
        if (isSupervisor && item.id === 'groups') return false;
        if (!isSupervisor && item.id === 'officers') return false;
        return true;
      }).map((item) =>
        item.children && isSupervisor
          ? { ...item, children: item.children.filter((ch) => ch.id !== 'backtest') }
          : item
      ),
    [isSupervisor]
  );

  const [nav, setNav] = useState('home');
  const [tickets, setTickets] = useState([]);
  const [officersList, setOfficersList] = useState([]);
  const [offName, setOffName] = useState('');
  const [offDept, setOffDept] = useState(departments[0]?.department_id || 'D001');
  const [offUser, setOffUser] = useState('');
  const [offPhone, setOffPhone] = useState('');
  const [offPw, setOffPw] = useState('');
  const [editingOfficer, setEditingOfficer] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', department_id: '', phone: '', username: '' });
  const [resetPwOfficer, setResetPwOfficer] = useState(null);
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [clusters, setClusters] = useState([]);
  const [expandedCluster, setExpandedCluster] = useState(null);
  const [clusterMembers, setClusterMembers] = useState([]);
  const [clusterLoading, setClusterLoading] = useState(false);

  const [auditLogs, setAuditLogs] = useState([]);
  const [auditSearch, setAuditSearch] = useState('');
  const [auditActor, setAuditActor] = useState('ALL');
  const userNotifKey = currentUser?.user_id || currentUser?.username || 'anon';
  const readStorageKey = `samadhan_officer_notif_read_${userNotifKey}`;
  const newAlertsStorageKey = `samadhan_officer_new_alerts_${userNotifKey}`;
  const knownTicketIdsRef = useRef(new Set());
  const hasBaselineRef = useRef(false);
  const alertsBarRef = useRef(null);

  const [alerts, setAlerts] = useState([]);
  const [newComplaintAlerts, setNewComplaintAlerts] = useState(() => {
    try {
      const raw = window.localStorage.getItem(newAlertsStorageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [readAlertIds, setReadAlertIds] = useState(() => {
    try {
      const raw = window.localStorage.getItem(readStorageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(parsed) ? parsed : []);
    } catch {
      return new Set();
    }
  });
  const [alertsPanelOpen, setAlertsPanelOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const [showProfile, setShowProfile] = useState(false);
  const [showReceiptFor, setShowReceiptFor] = useState(null);
  const [showLocationFor, setShowLocationFor] = useState(null);

  // Complaints filter
  const [search, setSearch] = useState('');
  const [filterKind, setFilterKind] = useState('all'); // all | open | due_soon | overdue | review | resolved
  const [deptFilter, setDeptFilter] = useState('ALL'); // Supervisor cross-department filter

  // Detail state
  const activeDetailRef = useRef(null);
  const [selected, setSelected] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [timeline, setTimeline] = useState([]);
  const [infoRequests, setInfoRequests] = useState([]);
  const [preMortem, setPreMortem] = useState(null);
  const [preMortemLoading, setPreMortemLoading] = useState(false);

  // Take action form state
  const [actionType, setActionType] = useState('resolve');
  const [infoReqType, setInfoReqType] = useState('LOCATION_TEXT');
  const [actionNote, setActionNote] = useState('');
  const [reassignDept, setReassignDept] = useState('');
  const [afterFixPhoto, setAfterFixPhoto] = useState('');
  const [afterFixPhotoName, setAfterFixPhotoName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    hasBaselineRef.current = false;
    knownTicketIdsRef.current = new Set();
    try {
      const rawRead = window.localStorage.getItem(readStorageKey);
      const parsedRead = rawRead ? JSON.parse(rawRead) : [];
      setReadAlertIds(new Set(Array.isArray(parsedRead) ? parsedRead : []));
    } catch {
      setReadAlertIds(new Set());
    }
    try {
      const rawNew = window.localStorage.getItem(newAlertsStorageKey);
      const parsedNew = rawNew ? JSON.parse(rawNew) : [];
      setNewComplaintAlerts(Array.isArray(parsedNew) ? parsedNew : []);
    } catch {
      setNewComplaintAlerts([]);
    }
  }, [readStorageKey, newAlertsStorageKey]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setAlertsPanelOpen(false);
    };
    const onMouseDown = (e) => {
      if (alertsBarRef.current && !alertsBarRef.current.contains(e.target)) {
        setAlertsPanelOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onMouseDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onMouseDown);
    };
  }, []);

  const persistReadIds = (nextSet) => {
    setReadAlertIds(nextSet);
    try {
      window.localStorage.setItem(readStorageKey, JSON.stringify([...nextSet]));
    } catch {
      // ignore storage quota errors
    }
  };

  const persistNewAlerts = (nextList) => {
    const capped = nextList.slice(0, 40);
    setNewComplaintAlerts(capped);
    try {
      window.localStorage.setItem(newAlertsStorageKey, JSON.stringify(capped));
    } catch {
      // ignore storage quota errors
    }
  };

  const detectNewComplaints = (deptFiltered, { notifyNew = true } = {}) => {
    const known = knownTicketIdsRef.current;
    if (!hasBaselineRef.current) {
      knownTicketIdsRef.current = new Set(deptFiltered.map((t) => t.grievance_id).filter(Boolean));
      hasBaselineRef.current = true;
      return;
    }
    const arrived = [];
    for (const t of deptFiltered) {
      const gid = t?.grievance_id;
      if (!gid || known.has(gid)) continue;
      known.add(gid);
      if (notifyNew) {
        arrived.push({
          id: `new-complaint-${gid}`,
          kind: 'NEW_COMPLAINT',
          grievance_id: gid,
          category: t.category || '',
          timestamp: t.submission_date || new Date().toISOString().replace('T', ' ').slice(0, 19),
        });
      }
    }
    if (arrived.length > 0) {
      const prev = newAlertsRef.current || [];
      persistNewAlerts([
        ...arrived,
        ...prev.filter((existing) => !arrived.some((a) => a.id === existing.id)),
      ]);
    }
  };

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [list, cl, al, notif, offs] = await Promise.all([
        fetchLiveGrievances(),
        isSupervisor ? Promise.resolve({ clusters: [] }) : fetchClusterReport(2).catch(() => ({ clusters: [] })),
        fetchAuditLogs({ limit: 120 }).catch(() => []),
        fetchNotifications().catch(() => ({ notifications: [] })),
        isSupervisor ? fetchAdminOfficers().catch(() => []) : Promise.resolve([]),
      ]);
      const safe = Array.isArray(list) ? list : [];
      const deptFiltered = currentUser?.role === 'officer' && currentUser?.department_id
        ? safe.filter((t) => t.department_id === currentUser.department_id)
        : safe;
      detectNewComplaints(deptFiltered, { notifyNew: true });
      setTickets(deptFiltered);
      setClusters(Array.isArray(cl?.clusters) ? cl.clusters : []);
      setAuditLogs(Array.isArray(al) ? al : []);
      setAlerts(Array.isArray(notif?.notifications) ? notif.notifications : []);
      setOfficersList(Array.isArray(offs) ? offs : []);
    } catch (err) {
      setError(err?.message || c.errLoad);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [currentUser?.department_id, isSupervisor, userNotifKey]);

  // Silent background polling (never blinks, never interrupts form state or focus)
  const newAlertsRef = useRef(newComplaintAlerts);
  useEffect(() => {
    newAlertsRef.current = newComplaintAlerts;
  }, [newComplaintAlerts]);

  useEffect(() => {
    let active = true;
    const poll = async () => {
      if (!active || document.hidden || !hasBaselineRef.current) return;
      try {
        const [list, notif] = await Promise.all([
          fetchLiveGrievances().catch(() => null),
          fetchNotifications().catch(() => null),
        ]);
        if (!active) return;
        if (Array.isArray(list)) {
          const deptFiltered = currentUser?.role === 'officer' && currentUser?.department_id
            ? list.filter((t) => t.department_id === currentUser.department_id)
            : list;
          const known = knownTicketIdsRef.current;
          const arrived = [];
          for (const t of deptFiltered) {
            const gid = t?.grievance_id;
            if (!gid || known.has(gid)) continue;
            known.add(gid);
            arrived.push({
              id: `new-complaint-${gid}`,
              kind: 'NEW_COMPLAINT',
              grievance_id: gid,
              category: t.category || '',
              timestamp: t.submission_date || new Date().toISOString().replace('T', ' ').slice(0, 19),
            });
          }
          if (arrived.length > 0) {
            const prev = newAlertsRef.current || [];
            persistNewAlerts([
              ...arrived,
              ...prev.filter((existing) => !arrived.some((a) => a.id === existing.id)),
            ]);
          }
          setTickets(deptFiltered);
        }
        if (Array.isArray(notif?.notifications)) {
          setAlerts(notif.notifications);
        }
      } catch {
        // Silent poll failures never interrupt officer work
      }
    };
    const timer = window.setInterval(poll, 30000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [currentUser?.department_id, currentUser?.role, newAlertsStorageKey]);

  const getAlertTitle = (n) => {
    if (n.kind === 'NEW_COMPLAINT') return c.newComplaintTitle;
    if (n.action === 'INFO_REQUEST_ANSWERED' || n.action === 'INFO_REQUEST_DECLINED') return c.citizenReplyTitle;
    if (n.action === 'CITIZEN_REPORT_EDITED') return c.citizenEditTitle;
    if (n.kind === 'CITIZEN_UPDATE') return c.citizenUpdateTitle;
    return n.title || c.citizenUpdateTitle;
  };

  const getAlertMessage = (n) => {
    if (n.kind === 'NEW_COMPLAINT') return c.newComplaintMsg(n.grievance_id, n.category);
    return n.message || '';
  };

  const allAlerts = useMemo(() => {
    const merged = [...newComplaintAlerts, ...alerts];
    const seen = new Set();
    const deduped = [];
    for (const item of merged) {
      if (!item?.id || seen.has(item.id)) continue;
      seen.add(item.id);
      deduped.push({
        ...item,
        isUnread: !readAlertIds.has(item.id),
      });
    }
    deduped.sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));
    return deduped;
  }, [newComplaintAlerts, alerts, readAlertIds]);

  const unreadCount = useMemo(
    () => allAlerts.filter((n) => n.isUnread).length,
    [allAlerts]
  );

  const latestUnread = useMemo(
    () => allAlerts.find((n) => n.isUnread) || null,
    [allAlerts]
  );

  const markAlertRead = (id) => {
    if (!id || readAlertIds.has(id)) return;
    const next = new Set(readAlertIds);
    next.add(id);
    persistReadIds(next);
  };

  const markAllAlertsRead = () => {
    const next = new Set(readAlertIds);
    let changed = false;
    for (const n of allAlerts) {
      if (!next.has(n.id)) {
        next.add(n.id);
        changed = true;
      }
    }
    if (changed) persistReadIds(next);
  };

  const openAlertComplaint = (alertItem) => {
    if (!alertItem) return;
    markAlertRead(alertItem.id);
    setAlertsPanelOpen(false);
    if (alertItem.grievance_id) {
      openDetail(alertItem.grievance_id);
    }
  };

  const matchesFilterKind = (t, kind) => {
    if (kind === 'open') return !isTicketResolved(t) && !isAwaitingConfirmation(t);
    if (kind === 'due_soon') {
      if (isTicketResolved(t)) return false;
      const m = getDeadlineMetrics(t);
      return t.sla_alert_tier === 'ORANGE' || m.kind === 'due_today';
    }
    if (kind === 'overdue') return !isTicketResolved(t) && getDeadlineMetrics(t).kind === 'overdue';
    if (kind === 'review') return t.policy_gate_status === 'HUMAN_REVIEW_REQUIRED' || t.status === 'Flagged - Spam Review';
    if (kind === 'resolved') return isTicketResolved(t);
    return true;
  };

  const openFilteredComplaints = (kind) => {
    setSearch('');
    setDeptFilter('ALL');
    setFilterKind(kind);
    setNav('complaints');
  };

  const openDepartmentComplaints = (deptId, kind = 'all') => {
    setSearch('');
    setDeptFilter(deptId || 'ALL');
    setFilterKind(kind);
    setNav('complaints');
  };

  const deptSummaryRows = useMemo(() => {
    const map = {};
    for (const t of tickets) {
      const id = t.department_id || 'UNASSIGNED';
      if (!map[id]) {
        const deptMeta = departments.find((d) => d.department_id === id);
        map[id] = {
          id,
          name: id === 'UNASSIGNED' ? c.unassignedDept : (deptMeta?.department_name || id),
          total: 0,
          open: 0,
          overdue: 0,
          resolved: 0,
        };
      }
      map[id].total += 1;
      if (matchesFilterKind(t, 'open')) map[id].open += 1;
      if (matchesFilterKind(t, 'overdue')) map[id].overdue += 1;
      if (matchesFilterKind(t, 'resolved')) map[id].resolved += 1;
    }
    return Object.values(map).sort((a, b) => b.overdue - a.overdue || b.total - a.total || a.id.localeCompare(b.id));
  }, [tickets, departments, c.unassignedDept]);

  const counts = useMemo(() => ({
    all: tickets.length,
    open: tickets.filter((t) => matchesFilterKind(t, 'open')).length,
    due_soon: tickets.filter((t) => matchesFilterKind(t, 'due_soon')).length,
    overdue: tickets.filter((t) => matchesFilterKind(t, 'overdue')).length,
    review: tickets.filter((t) => matchesFilterKind(t, 'review')).length,
    resolved: tickets.filter((t) => matchesFilterKind(t, 'resolved')).length,
  }), [tickets]);

  const filteredTickets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter((t) => {
      if (isSupervisor && deptFilter !== 'ALL') {
        const tkDept = t.department_id || 'UNASSIGNED';
        if (tkDept !== deptFilter) return false;
      }
      if (!matchesFilterKind(t, filterKind)) return false;
      if (q) {
        const hay = [t.grievance_id, t.complaint_text, t.original_text, t.broad_location_taluka, t.category, t.department_id]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tickets, search, filterKind, deptFilter, isSupervisor]);

  const filteredAuditLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return auditLogs.filter((l) => {
      const actorStr = String(l.actor || '').toUpperCase();
      if (auditActor === 'OFFICER' && !actorStr.includes('OFFICER') && !actorStr.includes('ADMIN')) return false;
      if (auditActor === 'SYSTEM' && !actorStr.includes('AI') && !actorStr.includes('SYSTEM')) return false;
      if (auditActor === 'CITIZEN' && !actorStr.includes('CITIZEN')) return false;
      if (q) {
        const hay = [l.grievance_id, l.actor, l.tool_action, l.reasoning].filter(Boolean).join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [auditLogs, auditSearch, auditActor]);

  const openDetail = async (ticketOrId) => {
    const gid = typeof ticketOrId === 'string' ? ticketOrId : ticketOrId?.grievance_id;
    if (!gid) {
      setDetailError(c.errDetail);
      setSelected(null);
      setNav('detail');
      return;
    }
    const localTicket = typeof ticketOrId === 'object' && ticketOrId !== null
      ? ticketOrId
      : tickets.find((t) => t.grievance_id === gid) || null;
    activeDetailRef.current = gid;
    setSelected(localTicket);
    setNotice('');
    setError('');
    setDetailError('');
    setActionNote('');
    setAfterFixPhoto('');
    setAfterFixPhotoName('');
    setPreMortem(null);
    setNav('detail');

    // Reset restricted info request type if protected
    if (localTicket && (localTicket.sensitive || localTicket.identity_hiding)) {
      setInfoReqType('LOCATION_TEXT');
    }

    setDetailLoading(true);
    try {
      const detailPromise = isSupervisor
        ? Promise.resolve(localTicket || Promise.reject(new Error(c.errDetail)))
        : fetchGrievanceById(gid);

      const [fresh, tl, reqs, risk] = await Promise.all([
        detailPromise,
        fetchComplaintTimeline(gid, 'officer').catch(() => []),
        fetchInfoRequests(gid).catch(() => []),
        fetchSLARisk(gid).catch(() => null),
      ]);
      if (activeDetailRef.current !== gid) return;
      setSelected(fresh);
      setTimeline(Array.isArray(tl) ? tl : []);
      setInfoRequests(Array.isArray(reqs) ? reqs : []);
      if (risk) setPreMortem((prev) => prev || risk);
    } catch (err) {
      if (activeDetailRef.current !== gid) return;
      setDetailError(err?.message || c.errDetail);
      if (!localTicket) setSelected(null);
    } finally {
      if (activeDetailRef.current === gid) setDetailLoading(false);
    }
  };

  const handleCheckPreMortem = async () => {
    if (!selected?.grievance_id) return;
    setPreMortemLoading(true);
    try {
      const res = await fetchSLAPreMortem(selected.grievance_id);
      setPreMortem(res);
    } catch (err) {
      notify({ type: 'error', message: err?.message || c.errSave });
    } finally {
      setPreMortemLoading(false);
    }
  };

  const handleToggleCluster = async (cluster) => {
    const gid = cluster.incident_group_id;
    if (expandedCluster === gid) {
      setExpandedCluster(null);
      setClusterMembers([]);
      return;
    }
    setExpandedCluster(gid);
    setClusterLoading(true);
    try {
      const res = await fetchClusterMembers(gid);
      setClusterMembers(Array.isArray(res?.members) ? res.members : (Array.isArray(res) ? res : []));
    } catch (err) {
      setClusterMembers([]);
      notify({ type: 'error', message: err?.message || c.errLoad });
    } finally {
      setClusterLoading(false);
    }
  };

  const handleTakeAction = async (e) => {
    e.preventDefault();
    if (!selected || submitting) return;
    const noteOptional = ['progress', 'confirm_group', 'release_spam', 'reject_spam', 'execute_actions'].includes(actionType);
    if (!noteOptional && !actionNote.trim()) {
      setError(c.errNoteReq);
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const gid = selected.grievance_id;
      const isProtected = Boolean(selected.sensitive || selected.identity_hiding);
      if (actionType === 'resolve') {
        const finalText = afterFixPhotoName
          ? `${actionNote.trim()} [Verification photo attached: ${afterFixPhotoName}]`
          : actionNote.trim();
        await updateGrievanceStatus(gid, { status: 'Resolved', actor: 'HUMAN_OFFICER', resolution_text: finalText });
        if (afterFixPhoto && !isProtected) {
          await addTimelineMilestone(gid, {
            new_status: 'Proposed Resolved',
            stage_name: 'After-Fix Photo (Proposed Resolved)',
            description: actionNote.trim(),
            supporting_photo_url: afterFixPhoto,
            updated_by: currentUser?.name || 'Duty Officer',
            updated_by_role: (currentUser?.role || 'officer').toUpperCase(),
            is_public: true,
          }).catch(() => {});
        }
        setNotice(c.savedResolve(gid));
      } else if (actionType === 'progress') {
        await updateGrievanceStatus(gid, { status: 'In Progress', actor: 'HUMAN_OFFICER', resolution_text: actionNote.trim() || undefined });
        setNotice(c.savedProgress(gid));
      } else if (actionType === 'reassign') {
        if (!reassignDept) {
          setError(c.errDeptReq);
          setSubmitting(false);
          return;
        }
        await assignGrievance(gid, { department_id: reassignDept, officer_notes: actionNote.trim() });
        setNotice(c.savedReassign(gid));
      } else if (actionType === 'note') {
        await addTimelineMilestone(gid, {
          stage_name: 'Officer update',
          new_status: selected.status || 'In Progress',
          description: actionNote.trim(),
          remarks: actionNote.trim(),
          is_public: true,
        });
        setNotice(c.savedNote(gid));
      } else if (actionType === 'info') {
        const reqTypeToSend = isProtected && (infoReqType === 'GPS' || infoReqType === 'PHOTO')
          ? 'LOCATION_TEXT'
          : infoReqType;
        await createInfoRequest(gid, { type: reqTypeToSend, note: actionNote.trim() });
        setNotice(c.savedInfo(gid));
      } else if (actionType === 'reopen') {
        await updateGrievanceStatus(gid, { status: 'Reopened', actor: 'HUMAN_OFFICER', dispute_reason: actionNote.trim() });
        setNotice(c.savedReopen(gid));
      } else if (actionType === 'confirm_group') {
        const target = selected.suggested_incident_id || `INC-${gid}`;
        await confirmIncidentGroup(gid, { incident_group_id: target });
        setNotice(c.savedGroup(target, gid));
      } else if (actionType === 'release_spam') {
        await releaseFlaggedGrievance(gid);
        setNotice(c.savedRelease(gid));
      } else if (actionType === 'reject_spam') {
        await updateGrievanceStatus(gid, {
          status: 'Rejected - Spam',
          actor: 'HUMAN_OFFICER',
          resolution_text: actionNote.trim() || 'Confirmed spam/invalid complaint after human review.',
        });
        setNotice(c.savedReject(gid));
      } else if (actionType === 'execute_actions') {
        await executeActions(gid, { language: selected.detected_language || lang || 'mr', force_webhook: true });
        setNotice(c.savedExecute(gid));
      }
      setActionNote('');
      setAfterFixPhoto('');
      setAfterFixPhotoName('');
      await loadData();
      if (!(actionType === 'reassign' && currentUser?.role === 'officer' && currentUser?.department_id && reassignDept !== currentUser.department_id)) {
        await openDetail(gid);
      } else {
        setNav('complaints');
      }
    } catch (err) {
      setError(err?.message || c.errSave);
    } finally {
      setSubmitting(false);
    }
  };

  const renderContent = () => {
    if (nav === 'home') {
      const rows = [
        [c.totalComplaints, counts.all, 'all'],
        [c.open, counts.open, 'open'],
        [c.dueSoon, counts.due_soon, 'due_soon'],
        [c.overdue, counts.overdue, 'overdue'],
        [c.needsReview, counts.review, 'review'],
        [c.resolved, counts.resolved, 'resolved'],
      ];
      return (
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-6">
          {isSupervisor ? (
            <div className="p-4 sm:p-5 bg-white border border-[var(--ux4g-border-color-neutral-subtle)] border-l-4 border-l-amber-600 rounded-[4px] space-y-2">
              <div className="inline-flex items-center px-2.5 py-0.5 rounded-[4px] bg-amber-100 text-amber-950 text-xs font-bold uppercase tracking-wider">
                {c.supervisorBadge}
              </div>
              <h1 className="text-2xl font-bold text-[var(--ux4g-color-primary-800)]">
                {c.supervisorGlance}
              </h1>
              <p className="text-sm text-[var(--ux4g-text-neutral-secondary)]">{c.supervisorDesc}</p>
            </div>
          ) : (
            <h1 className="text-2xl font-bold text-[var(--ux4g-color-primary-800)]">
              {c.atAGlance}
            </h1>
          )}
          {error && <p role="alert" className="text-sm text-[var(--ux4g-text-error-default)] font-semibold">{error}</p>}
          {loading ? (
            <div className="h-40 bg-[var(--ux4g-color-primary-50)] rounded-[4px] animate-pulse" />
          ) : (
            <div className="space-y-6">
              {isSupervisor && (
                <section className="space-y-2">
                  <h2 className="text-lg font-bold text-[var(--ux4g-color-primary-800)]">{c.quickReportsTitle}</h2>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={downloadingPdf}
                      onClick={async () => {
                        setDownloadingPdf(true);
                        try {
                          await downloadAllDepartmentsWeeklyReport('Nanded District');
                        } catch (err) {
                          notify({ type: 'error', message: err?.message || c.errLoad });
                        } finally {
                          setDownloadingPdf(false);
                        }
                      }}
                      className="min-h-[44px] px-4 py-2 bg-[var(--ux4g-color-primary-800)] hover:bg-[var(--ux4g-color-primary-600)] disabled:opacity-60 text-white text-sm font-semibold rounded-[4px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ux4g-color-primary-800)] cursor-pointer"
                    >
                      {downloadingPdf ? c.downloadingPdf : c.quickWeeklyBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => setNav('reports')}
                      className="min-h-[44px] px-4 py-2 bg-white border border-[var(--ux4g-color-primary-800)] text-[var(--ux4g-color-primary-800)] hover:bg-[var(--ux4g-color-primary-50)] text-sm font-semibold rounded-[4px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ux4g-color-primary-800)] cursor-pointer"
                    >
                      {c.quickReportsBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => setNav('performance')}
                      className="min-h-[44px] px-4 py-2 bg-white border border-[var(--ux4g-border-color-neutral-subtle)] text-[var(--ux4g-text-neutral-primary)] hover:bg-[var(--ux4g-color-primary-50)] text-sm font-semibold rounded-[4px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ux4g-color-primary-800)] cursor-pointer"
                    >
                      {c.quickPerfBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => setNav('audit')}
                      className="min-h-[44px] px-4 py-2 bg-white border border-[var(--ux4g-border-color-neutral-subtle)] text-[var(--ux4g-text-neutral-primary)] hover:bg-[var(--ux4g-color-primary-50)] text-sm font-semibold rounded-[4px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ux4g-color-primary-800)] cursor-pointer"
                    >
                      {c.quickAuditBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => setNav('officers')}
                      className="min-h-[44px] px-4 py-2 bg-white border border-[var(--ux4g-border-color-neutral-subtle)] text-[var(--ux4g-text-neutral-primary)] hover:bg-[var(--ux4g-color-primary-50)] text-sm font-semibold rounded-[4px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ux4g-color-primary-800)] cursor-pointer"
                    >
                      {c.quickOfficersBtn}
                    </button>
                  </div>
                </section>
              )}

              <div className="max-w-xl border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] overflow-hidden">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[var(--ux4g-color-primary-50)] border-b border-[var(--ux4g-border-color-neutral-subtle)] text-[var(--ux4g-color-primary-800)]">
                    <tr>
                      <th className="py-3 px-4 font-bold">{c.categoryCol}</th>
                      <th className="py-3 px-4 font-bold text-right">{c.countCol}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--ux4g-border-color-neutral-subtle)]">
                    {rows.map(([label, val, kind]) => (
                      <tr key={kind} className="bg-white">
                        <td colSpan={2} className="p-0">
                          <button
                            type="button"
                            onClick={() => openFilteredComplaints(kind)}
                            aria-label={`${label}: ${val}`}
                            className="group w-full min-h-[44px] flex items-center justify-between gap-4 py-3 px-4 text-left text-[var(--ux4g-text-neutral-primary)] hover:bg-[var(--ux4g-color-primary-50)] hover:text-[var(--ux4g-color-primary-800)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--ux4g-color-primary-800)] focus-visible:bg-[var(--ux4g-color-primary-50)] focus-visible:text-[var(--ux4g-color-primary-800)] transition-colors cursor-pointer"
                          >
                            <span className="font-medium break-words group-hover:underline group-focus-visible:underline">
                              {label}
                            </span>
                            <span className="shrink-0 text-right tabular-nums text-[var(--ux4g-color-primary-600)] group-hover:text-[var(--ux4g-color-primary-800)] group-focus-visible:text-[var(--ux4g-color-primary-800)] font-bold underline">
                              {val}
                            </span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {isSupervisor && (
                <section className="space-y-2">
                  <h2 className="text-lg font-bold text-[var(--ux4g-color-primary-800)]">{c.deptOverviewTitle}</h2>
                  {deptSummaryRows.length === 0 ? (
                    <p className="text-sm text-[var(--ux4g-text-neutral-secondary)]">{c.deptOverviewEmpty}</p>
                  ) : (
                    <>
                      <div className="hidden sm:block overflow-x-auto border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px]">
                        <table className="w-full text-sm text-left">
                          <thead className="bg-[var(--ux4g-color-primary-50)] border-b border-[var(--ux4g-border-color-neutral-subtle)] text-[var(--ux4g-color-primary-800)]">
                            <tr>
                              <th className="py-2.5 px-4 font-bold">{c.deptCol}</th>
                              <th className="py-2.5 px-4 font-bold text-right">{c.countCol}</th>
                              <th className="py-2.5 px-4 font-bold text-right">{c.openCol}</th>
                              <th className="py-2.5 px-4 font-bold text-right">{c.overdueCol}</th>
                              <th className="py-2.5 px-4 font-bold text-right">{c.resolvedCol}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--ux4g-border-color-neutral-subtle)] bg-white">
                            {deptSummaryRows.map((d) => (
                              <tr key={d.id} className="hover:bg-[var(--ux4g-color-primary-50)]/50">
                                <td className="py-2 px-4">
                                  <button
                                    type="button"
                                    onClick={() => openDepartmentComplaints(d.id, 'all')}
                                    className="min-h-[40px] text-left font-medium text-[var(--ux4g-color-primary-700)] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ux4g-color-primary-800)] cursor-pointer"
                                  >
                                    <span className="font-semibold">{d.name}</span>{' '}
                                    {d.id !== 'UNASSIGNED' && <span className="font-mono text-xs text-slate-600">({d.id})</span>}
                                  </button>
                                </td>
                                <td className="py-2 px-4 text-right tabular-nums">
                                  <button
                                    type="button"
                                    onClick={() => openDepartmentComplaints(d.id, 'all')}
                                    aria-label={`${d.name} ${c.countCol}: ${d.total}`}
                                    className="min-h-[40px] min-w-[40px] px-2 font-bold text-[var(--ux4g-color-primary-700)] underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ux4g-color-primary-800)] cursor-pointer"
                                  >
                                    {d.total}
                                  </button>
                                </td>
                                <td className="py-2 px-4 text-right tabular-nums">
                                  <button
                                    type="button"
                                    onClick={() => openDepartmentComplaints(d.id, 'open')}
                                    aria-label={`${d.name} ${c.openCol}: ${d.open}`}
                                    className="min-h-[40px] min-w-[40px] px-2 font-semibold text-[var(--ux4g-text-neutral-primary)] underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ux4g-color-primary-800)] cursor-pointer"
                                  >
                                    {d.open}
                                  </button>
                                </td>
                                <td className="py-2 px-4 text-right tabular-nums">
                                  <button
                                    type="button"
                                    onClick={() => openDepartmentComplaints(d.id, 'overdue')}
                                    aria-label={`${d.name} ${c.overdueCol}: ${d.overdue}`}
                                    className="min-h-[40px] min-w-[40px] px-2 font-bold text-[var(--ux4g-text-error-default)] underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-800 cursor-pointer"
                                  >
                                    {d.overdue}
                                  </button>
                                </td>
                                <td className="py-2 px-4 text-right tabular-nums">
                                  <button
                                    type="button"
                                    onClick={() => openDepartmentComplaints(d.id, 'resolved')}
                                    aria-label={`${d.name} ${c.resolvedCol}: ${d.resolved}`}
                                    className="min-h-[40px] min-w-[40px] px-2 font-semibold text-[var(--ux4g-text-success-default)] underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 cursor-pointer"
                                  >
                                    {d.resolved}
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <div className="sm:hidden space-y-2">
                        {deptSummaryRows.map((d) => (
                          <div key={d.id} className="p-3 bg-white border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] space-y-2">
                            <button
                              type="button"
                              onClick={() => openDepartmentComplaints(d.id, 'all')}
                              className="w-full min-h-[44px] flex items-center justify-between gap-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ux4g-color-primary-800)] cursor-pointer"
                            >
                              <span className="font-bold text-sm text-[var(--ux4g-color-primary-800)] break-words">
                                {d.name}{d.id !== 'UNASSIGNED' ? ` (${d.id})` : ''}
                              </span>
                              <span className="shrink-0 tabular-nums font-bold text-[var(--ux4g-color-primary-700)] underline">{d.total}</span>
                            </button>
                            <div className="grid grid-cols-3 gap-2 text-xs">
                              <button
                                type="button"
                                onClick={() => openDepartmentComplaints(d.id, 'open')}
                                className="min-h-[44px] px-2 py-1 border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] text-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--ux4g-color-primary-800)] cursor-pointer"
                              >
                                <span className="block text-slate-600">{c.openCol}</span>
                                <span className="font-bold tabular-nums">{d.open}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openDepartmentComplaints(d.id, 'overdue')}
                                className="min-h-[44px] px-2 py-1 border border-rose-300 rounded-[4px] text-center text-rose-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-800 cursor-pointer"
                              >
                                <span className="block">{c.overdueCol}</span>
                                <span className="font-bold tabular-nums">{d.overdue}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openDepartmentComplaints(d.id, 'resolved')}
                                className="min-h-[44px] px-2 py-1 border border-emerald-300 rounded-[4px] text-center text-emerald-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-800 cursor-pointer"
                              >
                                <span className="block">{c.resolvedCol}</span>
                                <span className="font-bold tabular-nums">{d.resolved}</span>
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </section>
              )}
            </div>
          )}
        </div>
      );
    }

    if (nav === 'complaints') {
      return (
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-5">
          <h1 className="text-2xl font-bold text-[var(--ux4g-color-primary-800)]">{c.complaintsTitle}</h1>

          <div className={`p-4 bg-[var(--ux4g-color-primary-50)] border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] grid grid-cols-1 ${isSupervisor ? 'sm:grid-cols-4' : 'sm:grid-cols-3'} gap-3 items-end`}>
            <div className="sm:col-span-2">
              <label htmlFor="off2-search" className="block text-sm font-bold text-[var(--ux4g-text-neutral-primary)] mb-1">{c.searchLabel}</label>
              <input
                id="off2-search"
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={c.searchPlaceholder}
                className="w-full min-h-[44px] px-3 py-2 border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] bg-white text-sm"
              />
            </div>
            {isSupervisor && (
              <div>
                <label htmlFor="off2-dept-filter" className="block text-sm font-bold text-[var(--ux4g-text-neutral-primary)] mb-1">{c.deptFilterLbl}</label>
                <select
                  id="off2-dept-filter"
                  value={deptFilter}
                  onChange={(e) => setDeptFilter(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] bg-white text-sm"
                >
                  <option value="ALL">{c.allDeptsOption}</option>
                  {deptSummaryRows.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.total})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label htmlFor="off2-filter" className="block text-sm font-bold text-[var(--ux4g-text-neutral-primary)] mb-1">{c.showLabel}</label>
              <select
                id="off2-filter"
                value={filterKind}
                onChange={(e) => setFilterKind(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] bg-white text-sm"
              >
                <option value="all">{c.all} ({counts.all})</option>
                <option value="open">{c.open} ({counts.open})</option>
                <option value="due_soon">{c.dueSoon} ({counts.due_soon})</option>
                <option value="overdue">{c.overdue} ({counts.overdue})</option>
                <option value="review">{c.needsReview} ({counts.review})</option>
                <option value="resolved">{c.resolved} ({counts.resolved})</option>
              </select>
            </div>
          </div>

          {filteredTickets.length === 0 ? (
            <p className="text-sm text-[var(--ux4g-text-neutral-secondary)]">{c.noMatch}</p>
          ) : (
            <div className="overflow-x-auto border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px]">
              <table className="w-full text-left border-collapse text-sm">
                <thead className="bg-[var(--ux4g-color-primary-50)] border-b border-[var(--ux4g-border-color-neutral-subtle)] text-[var(--ux4g-color-primary-800)]">
                  <tr>
                    <th className="py-3 px-4 font-bold">{c.numberCol}</th>
                    <th className="py-3 px-4 font-bold">{c.summaryCol}</th>
                    {isSupervisor && <th className="py-3 px-4 font-bold">{c.deptCol}</th>}
                    <th className="py-3 px-4 font-bold">{c.categoryCol}</th>
                    <th className="py-3 px-4 font-bold">{c.locCol}</th>
                    <th className="py-3 px-4 font-bold">{c.deadlineCol}</th>
                    <th className="py-3 px-4 font-bold">{c.statusCol}</th>
                    <th className="py-3 px-4 font-bold text-right">{c.actionCol}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ux4g-border-color-neutral-subtle)]">
                  {filteredTickets.map((t) => (
                    <tr key={t.grievance_id} className="hover:bg-[var(--ux4g-color-primary-50)]/40">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openDetail(t)}
                          className="font-mono font-bold text-[var(--ux4g-color-primary-600)] underline cursor-pointer"
                        >
                          {t.grievance_id}
                        </button>
                        {(t.stars || 1) > 1 && (
                          <span className="ml-1.5 text-xs font-bold text-amber-800">★×{t.stars}</span>
                        )}
                        {(t.open_info_requests_count || 0) > 0 && (
                          <span className="block text-[11px] font-bold text-amber-800 mt-0.5">{c.awaitingCitizen}</span>
                        )}
                      </td>
                      <td className="py-3 px-4 max-w-xs truncate">{t.ai_summary || t.complaint_text}</td>
                      {isSupervisor && <td className="py-3 px-4 font-mono text-xs">{t.department_id || '—'}</td>}
                      <td className="py-3 px-4">{t.category || '—'}</td>
                      <td className="py-3 px-4">{t.sensitive || t.identity_hiding ? c.hidden : (t.broad_location_taluka || '—')}</td>
                      <td className={`py-3 px-4 whitespace-nowrap ${getDeadlineColorClass(t)}`}>{getDeadlinePhrase(t, lang)}</td>
                      <td className={`py-3 px-4 whitespace-nowrap ${getStatusColorClass(t.status)}`}>{getPlainStatusLabel(t.status, lang)}</td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openDetail(t)}
                          className="min-h-[36px] px-3 py-1 bg-[var(--ux4g-color-primary-600)] text-white text-xs font-semibold rounded-[4px] cursor-pointer"
                        >
                          {c.viewDetail}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      );
    }

    if (nav === 'detail') {
      if (detailLoading && !selected) {
        return (
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8">
            <p className="text-sm font-semibold text-slate-700">{c.loadingDetail}</p>
          </div>
        );
      }
      if (!selected) {
        return (
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-4">
            <button
              type="button"
              onClick={() => setNav('complaints')}
              className="text-sm font-semibold text-[var(--ux4g-color-primary-600)] hover:underline cursor-pointer"
            >
              {c.backToComplaints}
            </button>
            <div role="alert" className="p-4 bg-rose-50 border border-rose-300 text-rose-900 rounded-[4px] space-y-3">
              <p className="text-sm font-bold">{detailError || c.errDetail}</p>
              {activeDetailRef.current && (
                <button
                  type="button"
                  onClick={() => openDetail(activeDetailRef.current)}
                  className="px-4 py-2 bg-white border border-rose-400 rounded-[4px] text-xs font-bold cursor-pointer"
                >
                  {c.retry}
                </button>
              )}
            </div>
          </div>
        );
      }

      const isProtected = Boolean(selected.sensitive || selected.identity_hiding);
      const needsHumanReview = selected.policy_gate_status === 'HUMAN_REVIEW_REQUIRED' || selected.status === 'Flagged - Spam Review';
      const origText = (selected.original_text || selected.original_complaint_text || '').trim();
      const engText = (selected.complaint_text || '').trim();
      const showTranslated = Boolean(origText && engText && origText !== engText);
      const deptName = departments.find((d) => d.department_id === selected.department_id)?.department_name;

      return (
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <button
                type="button"
                onClick={() => setNav('complaints')}
                className="text-sm font-semibold text-[var(--ux4g-color-primary-600)] hover:underline cursor-pointer mb-1 block"
              >
                {c.backToComplaints}
              </button>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold text-[var(--ux4g-color-primary-800)] font-mono">{selected.grievance_id}</h1>
                {(selected.stars || 1) > 1 && (
                  <span className="px-2 py-0.5 bg-amber-100 text-amber-900 rounded text-xs font-bold">★ × {selected.stars}</span>
                )}
                {infoRequests.filter((r) => r.status === 'OPEN').length > 0 && (
                  <span className="px-2 py-0.5 bg-amber-100 text-amber-950 rounded text-xs font-bold">{c.awaitingCitizen}</span>
                )}
              </div>
            </div>
            <span className={`text-sm font-bold ${getStatusColorClass(selected.status)}`}>{getPlainStatusLabel(selected.status, lang)}</span>
          </div>

          {notice && (
            <div role="status" className="p-3 bg-[var(--ux4g-color-primary-50)] border border-[var(--ux4g-text-success-default)] text-sm font-semibold rounded-[4px]">
              {notice}
            </div>
          )}
          {(error || detailError) && (
            <div role="alert" className="p-3 bg-rose-50 border border-rose-300 text-rose-900 text-sm font-semibold rounded-[4px] flex items-center justify-between gap-3">
              <span>{error || detailError}</span>
              {detailError && (
                <button type="button" onClick={() => openDetail(selected.grievance_id)} className="px-3 py-1 bg-white border border-rose-400 rounded text-xs font-bold cursor-pointer">
                  {c.retry}
                </button>
              )}
            </div>
          )}
          {isProtected && (
            <div className="p-3.5 bg-[var(--ux4g-bg-warning-soft)] border border-[var(--ux4g-text-warning-default)] text-sm font-bold rounded-[4px]">
              {c.protectedBanner}
            </div>
          )}
          {needsHumanReview && !isProtected && (
            <div className="p-3.5 bg-amber-50 border border-amber-400 text-amber-950 text-sm font-semibold rounded-[4px]">
              {c.reviewBanner}
            </div>
          )}

          {/* Label-value details table */}
          <div className="overflow-x-auto border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px]">
            <table className="w-full text-sm text-left">
              <tbody className="divide-y divide-[var(--ux4g-border-color-neutral-subtle)]">
                <tr><th className="py-2.5 px-4 bg-[var(--ux4g-color-primary-50)] w-56 font-bold">{c.citizenLbl}</th><td className="py-2.5 px-4">{isProtected ? c.hidden : (selected.citizen_name || '—')}</td></tr>
                <tr><th className="py-2.5 px-4 bg-[var(--ux4g-color-primary-50)] font-bold">{c.contactLbl}</th><td className="py-2.5 px-4 font-mono">{isProtected ? c.hidden : (selected.citizen_contact || '—')}</td></tr>
                <tr><th className="py-2.5 px-4 bg-[var(--ux4g-color-primary-50)] font-bold">{c.categoryCol}</th><td className="py-2.5 px-4">{selected.category || '—'}</td></tr>
                <tr><th className="py-2.5 px-4 bg-[var(--ux4g-color-primary-50)] font-bold">{c.deptCol}</th><td className="py-2.5 px-4">{deptName ? `${deptName} (${selected.department_id})` : (selected.department_id || '—')}</td></tr>
                <tr><th className="py-2.5 px-4 bg-[var(--ux4g-color-primary-50)] font-bold">{c.priorityLbl}</th><td className="py-2.5 px-4">{selected.priority || 'MEDIUM'} · ★ × {selected.stars || 1}</td></tr>
                <tr><th className="py-2.5 px-4 bg-[var(--ux4g-color-primary-50)] font-bold">{c.aiConfLbl}</th><td className="py-2.5 px-4">{selected.ai_confidence != null ? `${Math.round(Number(selected.ai_confidence) * 100)}%` : '—'}</td></tr>
                {(selected.policy_gate_reason || selected.policy_gate_status) && (
                  <tr><th className="py-2.5 px-4 bg-[var(--ux4g-color-primary-50)] font-bold">{c.policyReasonLbl}</th><td className="py-2.5 px-4">{selected.policy_gate_reason || selected.policy_gate_status}</td></tr>
                )}
                {(selected.incident_group_id || selected.suggested_incident_id) && (
                  <tr><th className="py-2.5 px-4 bg-[var(--ux4g-color-primary-50)] font-bold">{c.groupLbl}</th><td className="py-2.5 px-4 font-mono">{selected.incident_group_id || selected.suggested_incident_id}</td></tr>
                )}
                <tr><th className="py-2.5 px-4 bg-[var(--ux4g-color-primary-50)] font-bold">{c.locationLbl}</th><td className="py-2.5 px-4">{isProtected ? c.hidden : [selected.broad_location_locality, selected.broad_location_taluka, selected.district].filter(Boolean).join(', ') || '—'}</td></tr>
                <tr><th className="py-2.5 px-4 bg-[var(--ux4g-color-primary-50)] font-bold">{c.deadlineCol}</th><td className={`py-2.5 px-4 ${getDeadlineColorClass(selected)}`}>{getDeadlinePhrase(selected, lang)}</td></tr>
                <tr><th className="py-2.5 px-4 bg-[var(--ux4g-color-primary-50)] font-bold">{c.originalLbl}</th><td className="py-2.5 px-4 whitespace-pre-wrap">{origText || engText}</td></tr>
                {showTranslated && (
                  <tr>
                    <th className="py-2.5 px-4 bg-[var(--ux4g-color-primary-50)] font-bold">
                      {c.translationLbl} <span className="block text-xs font-normal text-slate-600">{c.aiTranslatedBadge}</span>
                    </th>
                    <td className="py-2.5 px-4 whitespace-pre-wrap">{engText}</td>
                  </tr>
                )}
                {!isProtected && selected.photo_url && (
                  <tr>
                    <th className="py-2.5 px-4 bg-[var(--ux4g-color-primary-50)] font-bold">{c.photoLbl}</th>
                    <td className="py-2.5 px-4">
                      {String(selected.photo_url).includes('.pdf') || String(selected.photo_url).startsWith('data:application/pdf') ? (
                        <a href={selected.photo_url} target="_blank" rel="noreferrer" className="text-[var(--ux4g-color-primary-600)] font-bold underline">
                          {c.openPdf}
                        </a>
                      ) : (
                        <img src={selected.photo_url} alt={c.photoLbl} className="max-h-56 rounded border border-slate-200 object-contain" />
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* SLA Risk & Pre-Mortem Check */}
          <div className="p-4 border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] bg-white space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[var(--ux4g-color-primary-800)]">{c.slaRiskLbl}</h2>
              <button
                type="button"
                disabled={preMortemLoading}
                onClick={handleCheckPreMortem}
                className="min-h-[38px] px-3 py-1.5 border border-[var(--ux4g-color-primary-600)] text-[var(--ux4g-color-primary-600)] rounded-[4px] text-xs font-semibold cursor-pointer"
              >
                {preMortemLoading ? c.checkingPreMortem : c.checkPreMortem}
              </button>
            </div>
            {preMortem && (
              <div className="text-xs text-slate-800 space-y-1">
                <p>
                  <strong>{preMortem.risk_level || preMortem.tier || selected.sla_alert_tier || 'NORMAL'}</strong>
                  {preMortem.risk_score !== undefined ? ` · ${Math.round(Number(preMortem.risk_score) * 100)}%` : ''}
                  {preMortem.summary ? ` — ${preMortem.summary}` : ''}
                </p>
                {Array.isArray(preMortem.top_factors) && preMortem.top_factors.length > 0 && (
                  <ul className="list-disc pl-5 text-slate-700">
                    {preMortem.top_factors.map((f, idx) => <li key={idx}>{f}</li>)}
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* Information Requests History */}
          <div className="p-4 border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] bg-white space-y-2">
            <h2 className="text-base font-bold text-[var(--ux4g-color-primary-800)]">{c.infoRequestsTitle}</h2>
            {infoRequests.length === 0 ? (
              <p className="text-xs text-[var(--ux4g-text-neutral-secondary)]">{c.noInfoRequests}</p>
            ) : (
              <div className="space-y-2">
                {infoRequests.map((r) => (
                  <div key={r.id} className="p-2.5 bg-slate-50 border border-slate-200 rounded-[4px] text-xs space-y-1">
                    <div className="flex flex-wrap justify-between gap-2">
                      <span className="font-mono font-bold">{r.type} · {r.status}</span>
                      <span className="text-slate-500">{r.created_at}</span>
                    </div>
                    <p className="text-slate-800">{r.note}</p>
                    {r.response_text && <p className="font-semibold text-emerald-900">↳ {r.response_text}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* ONE Take action form */}
          <form onSubmit={handleTakeAction} className="p-5 bg-[var(--ux4g-color-primary-50)] border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] space-y-4">
            <h2 className="text-lg font-bold text-[var(--ux4g-color-primary-800)]">{c.takeActionTitle}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="off2-action" className="block text-sm font-bold mb-1">{c.actionLabel}</label>
                <select
                  id="off2-action"
                  value={actionType}
                  onChange={(e) => setActionType(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] bg-white text-sm"
                >
                  <option value="resolve">{c.actResolve}</option>
                  <option value="progress">{c.actProgress}</option>
                  <option value="note">{c.actNote}</option>
                  <option value="info">{c.actInfo}</option>
                  {!isSupervisor && <option value="reassign">{c.actReassign}</option>}
                  {!isSupervisor && <option value="confirm_group">{c.actConfirmGroup}</option>}
                  {!isSupervisor && <option value="release_spam">{c.actReleaseSpam}</option>}
                  {!isSupervisor && <option value="reject_spam">{c.actRejectSpam}</option>}
                  <option value="execute_actions">{c.actExecute}</option>
                  <option value="reopen">{c.actReopen}</option>
                </select>
              </div>
              {actionType === 'reassign' && !isSupervisor && (
                <div>
                  <label htmlFor="off2-dept" className="block text-sm font-bold mb-1">{c.newDeptLabel}</label>
                  <select
                    id="off2-dept"
                    value={reassignDept}
                    onChange={(e) => setReassignDept(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] bg-white text-sm"
                  >
                    <option value="">{c.selectDept}</option>
                    {departments.map((d) => <option key={d.department_id} value={d.department_id}>{d.department_name}</option>)}
                  </select>
                </div>
              )}
              {actionType === 'info' && (
                <div>
                  <label htmlFor="off2-infotype" className="block text-sm font-bold mb-1">{c.infoTypeLabel}</label>
                  <select
                    id="off2-infotype"
                    value={infoReqType}
                    onChange={(e) => setInfoReqType(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] bg-white text-sm"
                  >
                    <option value="LOCATION_TEXT">{c.infoTypes.LOCATION_TEXT}</option>
                    <option value="DETAILS">{c.infoTypes.DETAILS}</option>
                    {!isProtected && <option value="GPS">{c.infoTypes.GPS}</option>}
                    {!isProtected && <option value="PHOTO">{c.infoTypes.PHOTO}</option>}
                  </select>
                  {isProtected && <p className="text-xs text-amber-900 mt-1">{c.infoProtectedHint}</p>}
                </div>
              )}
            </div>
            <div>
              <label htmlFor="off2-note" className="block text-sm font-bold mb-1">{c.noteLabel}</label>
              <textarea
                id="off2-note"
                rows={3}
                value={actionNote}
                onChange={(e) => setActionNote(e.target.value)}
                className="w-full p-3 border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] bg-white text-sm"
              />
              <p className="text-xs text-slate-600 mt-1">{c.noteOptionalHint}</p>
            </div>
            {actionType === 'resolve' && !isProtected && (
              <div className="space-y-1">
                <label className="block text-xs font-bold">{c.afterFixPhotoLabel}</label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      try {
                        const dataUrl = await readAfterFixPhoto(file);
                        setAfterFixPhoto(dataUrl);
                        setAfterFixPhotoName(file.name);
                      } catch (err) {
                        setError(err?.message || c.errSave);
                      }
                    }}
                    className="text-xs"
                  />
                  {afterFixPhotoName && (
                    <span className="text-xs font-semibold text-emerald-800">
                      {c.afterFixAttached} {afterFixPhotoName}{' '}
                      <button type="button" onClick={() => { setAfterFixPhoto(''); setAfterFixPhotoName(''); }} className="underline text-rose-700 ml-1 cursor-pointer">
                        {c.removePhoto}
                      </button>
                    </span>
                  )}
                </div>
              </div>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] px-6 py-2 bg-[var(--ux4g-color-primary-600)] hover:bg-[var(--ux4g-color-primary-800)] disabled:opacity-60 text-white font-semibold text-sm rounded-[4px] cursor-pointer"
            >
              {submitting ? c.saving : c.submitAction}
            </button>
          </form>

          {/* Evidence, Receipt & Map Controls */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowReceiptFor(selected.grievance_id)}
              className="min-h-[44px] px-4 py-2 border border-[var(--ux4g-color-primary-600)] text-[var(--ux4g-color-primary-600)] rounded-[4px] text-sm font-semibold cursor-pointer"
            >
              {c.receiptBtn}
            </button>
            {!isProtected && (
              <button
                type="button"
                onClick={() => setShowLocationFor(selected)}
                className="min-h-[44px] px-4 py-2 border border-[var(--ux4g-color-primary-600)] text-[var(--ux4g-color-primary-600)] rounded-[4px] text-sm font-semibold cursor-pointer"
              >
                {c.mapBtn}
              </button>
            )}
          </div>

          <EvidenceCard grievanceId={selected.grievance_id} />

          {/* Timeline table */}
          <div>
            <h2 className="text-lg font-bold text-[var(--ux4g-color-primary-800)] mb-2">{c.timelineTitle}</h2>
            {timeline.length === 0 ? (
              <p className="text-sm text-[var(--ux4g-text-neutral-secondary)]">{c.noTimeline}</p>
            ) : (
              <div className="overflow-x-auto border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px]">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[var(--ux4g-color-primary-50)] border-b border-[var(--ux4g-border-color-neutral-subtle)]">
                    <tr>
                      <th className="py-2.5 px-4 font-bold">{c.dateCol}</th>
                      <th className="py-2.5 px-4 font-bold">{c.eventCol}</th>
                      <th className="py-2.5 px-4 font-bold">{c.byCol}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--ux4g-border-color-neutral-subtle)]">
                    {timeline.map((ev, i) => (
                      <tr key={ev.id || i}>
                        <td className="py-2.5 px-4 font-mono text-xs whitespace-nowrap">{ev.timestamp}</td>
                        <td className="py-2.5 px-4">{ev.stage_name}{ev.description ? ` — ${ev.description}` : ''}</td>
                        <td className="py-2.5 px-4">{ev.updated_by || 'System'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      );
    }

    if (nav === 'groups') {
      return (
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-2xl font-bold text-[var(--ux4g-color-primary-800)]">{c.dupTitle}</h1>
            <button
              type="button"
              onClick={loadData}
              className="min-h-[40px] px-4 py-1.5 border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] text-xs font-semibold cursor-pointer"
            >
              {c.refresh}
            </button>
          </div>
          {clusters.length === 0 ? (
            <p className="text-sm text-[var(--ux4g-text-neutral-secondary)]">{c.noDups}</p>
          ) : (
            <div className="overflow-x-auto border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px]">
              <table className="w-full text-sm text-left">
                <thead className="bg-[var(--ux4g-color-primary-50)] border-b border-[var(--ux4g-border-color-neutral-subtle)]">
                  <tr>
                    <th className="py-3 px-4 font-bold">{c.groupIdCol}</th>
                    <th className="py-3 px-4 font-bold">{c.categoryCol}</th>
                    <th className="py-3 px-4 font-bold">{c.locCol}</th>
                    <th className="py-3 px-4 font-bold text-right">{c.reportsCol}</th>
                    <th className="py-3 px-4 font-bold text-right">{c.actionCol}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ux4g-border-color-neutral-subtle)]">
                  {clusters.map((cl) => {
                    const isExp = expandedCluster === cl.incident_group_id;
                    return (
                      <React.Fragment key={cl.incident_group_id}>
                        <tr>
                          <td className="py-3 px-4 font-mono font-bold text-[var(--ux4g-color-primary-600)]">{cl.incident_group_id}</td>
                          <td className="py-3 px-4">{cl.category}</td>
                          <td className="py-3 px-4">{cl.locality || cl.taluka}</td>
                          <td className="py-3 px-4 text-right tabular-nums font-bold">{cl.complaint_count || cl.count}</td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => handleToggleCluster(cl)}
                              className="text-xs font-bold text-[var(--ux4g-color-primary-600)] underline cursor-pointer"
                            >
                              {isExp ? c.hideMembers : c.inspectMembers}
                            </button>
                          </td>
                        </tr>
                        {isExp && (
                          <tr>
                            <td colSpan={5} className="bg-slate-50 p-4">
                              {clusterLoading ? (
                                <p className="text-xs text-slate-600">{c.loadingMembers}</p>
                              ) : (
                                <div className="space-y-2">
                                  {clusterMembers.map((m) => (
                                    <div key={m.grievance_id} className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-white border border-slate-200 rounded text-xs">
                                      <div className="min-w-0 flex-1">
                                        <span className="font-mono font-bold text-[var(--ux4g-color-primary-700)]">{m.grievance_id}</span>
                                        <span className="ml-2 text-slate-700">{m.ai_summary || m.complaint_text}</span>
                                      </div>
                                      <div className="flex items-center gap-2">
                                        {!m.incident_group_id && (
                                          <button
                                            type="button"
                                            onClick={async () => {
                                              await confirmIncidentGroup(m.grievance_id, { incident_group_id: cl.incident_group_id });
                                              setNotice(c.savedGroup(cl.incident_group_id, m.grievance_id));
                                              handleToggleCluster(cl);
                                              loadData();
                                            }}
                                            className="px-2.5 py-1 bg-emerald-700 text-white rounded text-xs font-bold cursor-pointer"
                                          >
                                            {c.confirmGroupBtn}
                                          </button>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() => openDetail(m)}
                                          className="px-2.5 py-1 border border-slate-300 rounded text-xs font-bold cursor-pointer"
                                        >
                                          {c.viewDetail}
                                        </button>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      );
    }

    if (nav === 'map') {
      return (
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-4">
          <h1 className="text-2xl font-bold text-[var(--ux4g-color-primary-800)]">{c.mapTitle}</h1>
          <HotspotMap onViewDetails={openDetail} />
        </div>
      );
    }

    if (nav === 'actions') {
      return (
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-4">
          <h1 className="text-2xl font-bold text-[var(--ux4g-color-primary-800)]">{c.actionCenterTitle}</h1>
          <ActionCenter />
        </div>
      );
    }

    if (nav === 'backtest' && !isSupervisor) {
      return (
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-4">
          <h1 className="text-2xl font-bold text-[var(--ux4g-color-primary-800)]">{c.backtestTitle}</h1>
          <SLABacktestProof />
        </div>
      );
    }

    if (nav === 'audit') {
      return (
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-4">
          <h1 className="text-2xl font-bold text-[var(--ux4g-color-primary-800)]">{c.auditTitle}</h1>
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={auditSearch}
              onChange={(e) => setAuditSearch(e.target.value)}
              placeholder={c.auditSearchPh}
              className="flex-1 min-w-[220px] min-h-[42px] px-3 py-2 border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] bg-white text-sm"
            />
            <select
              value={auditActor}
              onChange={(e) => setAuditActor(e.target.value)}
              className="min-h-[42px] px-3 py-2 border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] bg-white text-sm"
            >
              <option value="ALL">{c.allActors}</option>
              <option value="OFFICER">{c.officersActor}</option>
              <option value="SYSTEM">{c.systemActor}</option>
              <option value="CITIZEN">{c.citizenActor}</option>
            </select>
            <button
              type="button"
              onClick={() => downloadAuditLogExport('csv', {
                grievance_id: auditSearch.trim() || undefined,
                actor: auditActor !== 'ALL' ? auditActor : undefined,
              }).catch((e) => notify({ type: 'error', message: e.message }))}
              className="min-h-[42px] px-4 py-2 border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] text-xs font-bold cursor-pointer bg-white hover:bg-slate-50"
            >
              {c.exportCsv}
            </button>
            <button
              type="button"
              onClick={() => downloadAuditLogExport('pdf', {
                grievance_id: auditSearch.trim() || undefined,
                actor: auditActor !== 'ALL' ? auditActor : undefined,
              }).catch((e) => notify({ type: 'error', message: e.message }))}
              className="min-h-[42px] px-4 py-2 border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] text-xs font-bold cursor-pointer bg-white hover:bg-slate-50"
            >
              {c.exportPdf}
            </button>
            <button
              type="button"
              onClick={loadData}
              className="min-h-[42px] px-4 py-2 border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] text-xs font-bold cursor-pointer"
            >
              {c.refresh}
            </button>
          </div>
          <div className="overflow-x-auto border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px]">
            <table className="w-full text-sm text-left">
              <thead className="bg-[var(--ux4g-color-primary-50)] border-b border-[var(--ux4g-border-color-neutral-subtle)]">
                <tr>
                  <th className="py-2.5 px-4 font-bold">{c.dateCol}</th>
                  <th className="py-2.5 px-4 font-bold">{c.actorCol}</th>
                  <th className="py-2.5 px-4 font-bold">{c.actionCol}</th>
                  <th className="py-2.5 px-4 font-bold">{c.ticketCol}</th>
                  <th className="py-2.5 px-4 font-bold">{c.detailsCol}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ux4g-border-color-neutral-subtle)]">
                {filteredAuditLogs.slice(0, 100).map((l) => (
                  <tr key={l.log_id}>
                    <td className="py-2.5 px-4 font-mono text-xs whitespace-nowrap">{l.timestamp}</td>
                    <td className="py-2.5 px-4">{l.actor}</td>
                    <td className="py-2.5 px-4 font-semibold">{l.tool_action}</td>
                    <td className="py-2.5 px-4 font-mono">{l.grievance_id || '—'}</td>
                    <td className="py-2.5 px-4 max-w-md truncate">{l.reasoning || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    if (nav === 'officers' && isSupervisor) {
      return (
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-6">
          <h1 className="text-2xl font-bold text-[var(--ux4g-color-primary-800)]">{c.officersTitle}</h1>
          {notice && <p role="status" className="p-3 bg-[var(--ux4g-color-primary-50)] border border-[var(--ux4g-text-success-default)] text-sm font-semibold rounded-[4px]">{notice}</p>}
          {error && <p role="alert" className="p-3 bg-rose-50 border border-rose-300 text-sm font-semibold text-rose-900 rounded-[4px]">{error}</p>}

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setError('');
              setNotice('');
              try {
                await createOfficerAccount({
                  name: offName.trim(),
                  department_id: offDept,
                  username: offUser.trim() || undefined,
                  phone: offPhone.trim() || undefined,
                  temporary_password: offPw,
                  force_password_change: true,
                });
                setOffName(''); setOffUser(''); setOffPhone(''); setOffPw('');
                setNotice(c.officerCreated);
                await loadData();
              } catch (err) {
                setError(err?.message || c.errSave);
              }
            }}
            className="p-4 bg-[var(--ux4g-color-primary-50)] border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
          >
            <div>
              <label className="block text-xs font-bold mb-1">{c.fullNameReq}</label>
              <input required value={offName} onChange={(e) => setOffName(e.target.value)} className="w-full min-h-[44px] px-3 py-2 border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] bg-white text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">{c.deptReq}</label>
              <select value={offDept} onChange={(e) => setOffDept(e.target.value)} className="w-full min-h-[44px] px-3 py-2 border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] bg-white text-sm">
                {departments.map((d) => <option key={d.department_id} value={d.department_id}>{d.department_name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">{c.usernameLbl}</label>
              <input value={offUser} onChange={(e) => setOffUser(e.target.value)} className="w-full min-h-[44px] px-3 py-2 border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] bg-white text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">{c.phoneLbl}</label>
              <input value={offPhone} onChange={(e) => setOffPhone(e.target.value)} placeholder={c.phonePh} className="w-full min-h-[44px] px-3 py-2 border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] bg-white text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">{c.tempPwReq}</label>
              <input type="password" required minLength={6} value={offPw} onChange={(e) => setOffPw(e.target.value)} className="w-full min-h-[44px] px-3 py-2 border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] bg-white text-sm" />
            </div>
            <div className="sm:col-span-2 lg:col-span-5 flex justify-end">
              <button type="submit" className="min-h-[44px] px-5 py-2 bg-[var(--ux4g-color-primary-600)] text-white text-sm font-semibold rounded-[4px] cursor-pointer">
                {c.addOfficerBtn}
              </button>
            </div>
          </form>

          <div className="overflow-x-auto border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px]">
            <table className="w-full text-sm text-left">
              <thead className="bg-[var(--ux4g-color-primary-50)] border-b border-[var(--ux4g-border-color-neutral-subtle)]">
                <tr>
                  <th className="py-2.5 px-4 font-bold">{c.nameCol}</th>
                  <th className="py-2.5 px-4 font-bold">{c.usernameLbl}</th>
                  <th className="py-2.5 px-4 font-bold">{c.phoneLbl}</th>
                  <th className="py-2.5 px-4 font-bold">{c.deptCol}</th>
                  <th className="py-2.5 px-4 font-bold">{c.statusCol}</th>
                  <th className="py-2.5 px-4 font-bold text-right">{c.actionCol}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ux4g-border-color-neutral-subtle)]">
                {officersList.map((o) => (
                  <tr key={o.user_id}>
                    <td className="py-2.5 px-4 font-semibold">{o.name}</td>
                    <td className="py-2.5 px-4 font-mono">{o.username}</td>
                    <td className="py-2.5 px-4 font-mono">{o.phone || '—'}</td>
                    <td className="py-2.5 px-4 font-mono">{o.department_id}</td>
                    <td className="py-2.5 px-4">{o.is_active ? c.active : c.disabled}</td>
                    <td className="py-2.5 px-4 text-right space-x-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingOfficer(o);
                          setEditForm({
                            name: o.name || '',
                            department_id: o.department_id || (departments[0]?.department_id || 'D001'),
                            phone: o.phone || '',
                            username: o.username || '',
                          });
                        }}
                        className="text-[var(--ux4g-color-primary-600)] font-semibold underline cursor-pointer"
                      >
                        {c.editBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() => { setResetPwOfficer(o); setNewPasswordInput(''); }}
                        className="text-amber-800 font-semibold underline cursor-pointer"
                      >
                        {c.resetPwBtn}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await confirmAction({
                            title: `${o.is_active ? c.disableBtn : c.enableBtn} · @${o.username}`,
                            message: `${o.name} (@${o.username})`,
                            confirmLabel: o.is_active ? c.disableBtn : c.enableBtn,
                            tone: o.is_active ? 'danger' : 'success',
                          });
                          if (!ok?.confirmed) return;
                          await toggleOfficerStatus(o.user_id, !o.is_active);
                          await loadData();
                        }}
                        className="text-[var(--ux4g-color-primary-600)] font-semibold underline cursor-pointer"
                      >
                        {o.is_active ? c.disableBtn : c.enableBtn}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    if (nav === 'alerts') {
      return (
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold text-[var(--ux4g-color-primary-800)]">{c.alertsTitle}</h1>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-[4px] text-xs font-bold tabular-nums ${
                  unreadCount > 0 ? 'bg-rose-700 text-white' : 'bg-slate-200 text-slate-800'
                }`}
              >
                {c.unreadBadge(unreadCount)}
              </span>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllAlertsRead}
                className="min-h-[44px] px-4 py-2 border border-[var(--ux4g-color-primary-800)] bg-white text-[var(--ux4g-color-primary-800)] hover:bg-[var(--ux4g-color-primary-50)] rounded-[4px] text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ux4g-color-primary-800)] cursor-pointer"
              >
                {c.markAllReadBtn}
              </button>
            )}
          </div>
          {allAlerts.length === 0 ? (
            <p className="text-sm text-[var(--ux4g-text-neutral-secondary)]">{c.noAlerts}</p>
          ) : (
            <div className="divide-y divide-[var(--ux4g-border-color-neutral-subtle)] border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] bg-white overflow-hidden">
              {allAlerts.map((n) => (
                <div
                  key={n.id}
                  className={`p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
                    n.isUnread ? 'bg-[var(--ux4g-color-primary-50)]/60 border-l-4 border-l-rose-700' : 'bg-white'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => openAlertComplaint(n)}
                    className="min-h-[44px] flex-1 min-w-0 text-left space-y-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ux4g-color-primary-800)] cursor-pointer"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-[4px] text-[11px] font-bold ${
                        n.isUnread ? 'bg-rose-700 text-white' : 'bg-slate-200 text-slate-800'
                      }`}>
                        {n.isUnread ? c.newBadge : c.readBadge}
                      </span>
                      <span className="font-bold text-sm text-[var(--ux4g-color-primary-800)] hover:underline">
                        {getAlertTitle(n)}
                      </span>
                      {n.grievance_id && (
                        <span className="font-mono text-xs font-semibold text-[var(--ux4g-color-primary-600)] underline">
                          {n.grievance_id}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--ux4g-text-neutral-secondary)] break-words">
                      {getAlertMessage(n)}
                    </p>
                    {n.timestamp && (
                      <div className="text-[11px] font-mono text-slate-600">{n.timestamp}</div>
                    )}
                  </button>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {n.grievance_id && (
                      <button
                        type="button"
                        onClick={() => openAlertComplaint(n)}
                        className="min-h-[44px] px-3 py-1.5 bg-[var(--ux4g-color-primary-800)] hover:bg-[var(--ux4g-color-primary-600)] text-white rounded-[4px] text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ux4g-color-primary-800)] cursor-pointer"
                      >
                        {c.openComplaintBtn}
                      </button>
                    )}
                    {n.isUnread && (
                      <button
                        type="button"
                        onClick={() => markAlertRead(n.id)}
                        className="min-h-[44px] px-3 py-1.5 border border-[var(--ux4g-border-color-neutral-subtle)] bg-white text-[var(--ux4g-text-neutral-primary)] hover:bg-slate-50 rounded-[4px] text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ux4g-color-primary-800)] cursor-pointer"
                      >
                        {c.markReadBtn}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }

    if (nav === 'reports') {
      return (
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-4">
          <h1 className="text-2xl font-bold text-[var(--ux4g-color-primary-800)]">{c.reportsTitle}</h1>
          <p className="text-sm text-[var(--ux4g-text-neutral-secondary)]">
            {isSupervisor ? c.reportsDescSup : c.reportsDescOfficer}
          </p>
          <button
            type="button"
            disabled={downloadingPdf}
            onClick={async () => {
              setDownloadingPdf(true);
              try {
                if (isSupervisor) {
                  await downloadAllDepartmentsWeeklyReport('Nanded District');
                } else {
                  await downloadWeeklyReport('Nanded District');
                }
              } catch (err) {
                notify({ type: 'error', message: err?.message || c.errLoad });
              } finally {
                setDownloadingPdf(false);
              }
            }}
            className="min-h-[44px] px-5 py-2.5 bg-[var(--ux4g-color-primary-600)] text-white text-sm font-semibold rounded-[4px] cursor-pointer disabled:opacity-60"
          >
            {downloadingPdf ? c.downloadingPdf : c.downloadWeeklyPdf}
          </button>
        </div>
      );
    }

    return (
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-4">
        <h1 className="text-2xl font-bold text-[var(--ux4g-color-primary-800)]">{c.performanceTitle}</h1>
        <PerformanceTracker showBottlenecks={!isSupervisor} />
      </div>
    );
  };

  return (
    <GovShell
      currentUser={currentUser}
      navItems={navItems}
      activeNav={nav === 'detail' ? 'complaints' : nav}
      onSelectNav={(id) => { setNotice(''); setError(''); setNav(id); }}
      onOpenProfile={() => setShowProfile(true)}
      onLogout={onLogout}
    >
      {/* Persistent non-intrusive alerts bar (officer-only; keeps GovShell untouched) */}
      <div
        ref={alertsBarRef}
        className="bg-white border-b border-[var(--ux4g-border-color-neutral-subtle)] no-print"
      >
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="sr-only" aria-live="polite">
            {unreadCount > 0 ? c.toggleAlertsAria(unreadCount) : ''}
          </div>
          <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
            <button
              type="button"
              aria-expanded={alertsPanelOpen}
              aria-label={c.toggleAlertsAria(unreadCount)}
              onClick={() => setAlertsPanelOpen((v) => !v)}
              className="min-h-[40px] px-3 py-1.5 rounded-[4px] border border-[var(--ux4g-border-color-neutral-subtle)] bg-white hover:bg-[var(--ux4g-color-primary-50)] text-[var(--ux4g-color-primary-800)] text-xs font-bold inline-flex items-center gap-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ux4g-color-primary-800)] cursor-pointer shrink-0"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0 fill-none stroke-current" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
              <span>{c.alertsTitle}</span>
              <span
                className={`min-w-[1.25rem] px-1.5 py-0.5 rounded-[4px] text-[11px] font-bold tabular-nums text-center leading-none ${
                  unreadCount > 0 ? 'bg-rose-700 text-white' : 'bg-slate-200 text-slate-800'
                }`}
              >
                {unreadCount}
              </span>
            </button>
            {latestUnread && (
              <button
                type="button"
                onClick={() => openAlertComplaint(latestUnread)}
                className="min-h-[40px] text-left text-xs text-[var(--ux4g-text-neutral-primary)] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ux4g-color-primary-800)] min-w-0 truncate cursor-pointer"
              >
                <span className="font-bold text-rose-800">{c.latestAlertLabel}</span>{' '}
                <span>{getAlertTitle(latestUnread)}</span>{' '}
                {latestUnread.grievance_id && (
                  <span className="font-mono font-semibold text-[var(--ux4g-color-primary-700)] underline">
                    ({latestUnread.grievance_id})
                  </span>
                )}
              </button>
            )}
          </div>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllAlertsRead}
              className="min-h-[36px] px-2.5 py-1 text-xs font-semibold text-[var(--ux4g-color-primary-700)] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ux4g-color-primary-800)] cursor-pointer shrink-0"
            >
              {c.markAllReadBtn}
            </button>
          )}
        </div>

        {alertsPanelOpen && (
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pb-3">
            <div className="border border-[var(--ux4g-border-color-neutral-subtle)] rounded-[4px] bg-white overflow-hidden">
              <div className="px-3 py-2 bg-[var(--ux4g-color-primary-50)] border-b border-[var(--ux4g-border-color-neutral-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[var(--ux4g-color-primary-800)]">
                  {c.alertsTitle} ({c.unreadBadge(unreadCount)})
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => { setAlertsPanelOpen(false); setNav('alerts'); }}
                    className="font-semibold text-[var(--ux4g-color-primary-700)] underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ux4g-color-primary-800)] cursor-pointer"
                  >
                    {c.viewAllAlertsBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAlertsPanelOpen(false)}
                    className="font-semibold text-slate-700 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ux4g-color-primary-800)] cursor-pointer"
                  >
                    {c.closePanelBtn}
                  </button>
                </div>
              </div>
              {allAlerts.length === 0 ? (
                <p className="p-3 text-xs text-[var(--ux4g-text-neutral-secondary)]">{c.noAlerts}</p>
              ) : (
                <div className="divide-y divide-[var(--ux4g-border-color-neutral-subtle)] max-h-72 overflow-y-auto">
                  {allAlerts.slice(0, 6).map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => openAlertComplaint(n)}
                      className={`w-full min-h-[44px] px-3 py-2.5 text-left hover:bg-[var(--ux4g-color-primary-50)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--ux4g-color-primary-800)] cursor-pointer ${
                        n.isUnread ? 'border-l-4 border-l-rose-700 bg-[var(--ux4g-color-primary-50)]/40' : 'bg-white'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-[var(--ux4g-color-primary-800)]">{getAlertTitle(n)}</span>
                        {n.grievance_id && <span className="font-mono font-semibold text-[var(--ux4g-color-primary-600)]">{n.grievance_id}</span>}
                      </div>
                      <p className="text-xs text-[var(--ux4g-text-neutral-secondary)] break-words mt-0.5">{getAlertMessage(n)}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {renderContent()}
      <OfficerAccountModal isOpen={showProfile} onClose={() => setShowProfile(false)} currentUser={currentUser} />
      <ComplaintReceiptModal grievanceId={showReceiptFor} isOpen={Boolean(showReceiptFor)} onClose={() => setShowReceiptFor(null)} />
      {showLocationFor && (
        <LocationDetailsModal ticket={showLocationFor} onClose={() => setShowLocationFor(null)} />
      )}
      {editingOfficer && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setError('');
              try {
                await updateOfficerAccount(editingOfficer.user_id, {
                  name: editForm.name.trim(),
                  department_id: editForm.department_id,
                  phone: editForm.phone.trim(),
                  username: editForm.username.trim(),
                });
                setNotice(c.officerUpdated);
                setEditingOfficer(null);
                await loadData();
              } catch (err) {
                setError(err?.message || c.errSave);
              }
            }}
            className="bg-white rounded-[4px] max-w-md w-full p-5 border border-slate-300 shadow-2xl space-y-3 text-sm"
          >
            <h3 className="font-bold text-base text-[var(--ux4g-color-primary-800)]">{c.editOfficerTitle} ({editingOfficer.username})</h3>
            <div>
              <label className="block font-bold text-xs mb-1">{c.fullNameReq}</label>
              <input required value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} className="w-full min-h-[40px] px-3 py-1.5 border border-slate-300 rounded-[4px]" />
            </div>
            <div>
              <label className="block font-bold text-xs mb-1">{c.deptReq}</label>
              <select value={editForm.department_id} onChange={(e) => setEditForm({ ...editForm, department_id: e.target.value })} className="w-full min-h-[40px] px-3 py-1.5 border border-slate-300 rounded-[4px] bg-white">
                {departments.map((d) => <option key={d.department_id} value={d.department_id}>{d.department_name}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-bold text-xs mb-1">{c.usernameLbl}</label>
              <input required value={editForm.username} onChange={(e) => setEditForm({ ...editForm, username: e.target.value })} className="w-full min-h-[40px] px-3 py-1.5 border border-slate-300 rounded-[4px]" />
            </div>
            <div>
              <label className="block font-bold text-xs mb-1">{c.phoneLbl}</label>
              <input value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} placeholder={c.phonePh} className="w-full min-h-[40px] px-3 py-1.5 border border-slate-300 rounded-[4px]" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingOfficer(null)} className="min-h-[40px] px-4 py-1.5 border border-slate-300 rounded-[4px] font-semibold cursor-pointer">{c.cancel}</button>
              <button type="submit" className="min-h-[40px] px-4 py-1.5 bg-[var(--ux4g-color-primary-600)] text-white rounded-[4px] font-semibold cursor-pointer">{c.saveChanges}</button>
            </div>
          </form>
        </div>
      )}
      {resetPwOfficer && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (newPasswordInput.length < 6) {
                setError(c.newPwMinErr);
                return;
              }
              setError('');
              try {
                await resetOfficerPassword(resetPwOfficer.user_id, newPasswordInput);
                setNotice(c.pwResetDone);
                setResetPwOfficer(null);
                setNewPasswordInput('');
                await loadData();
              } catch (err) {
                setError(err?.message || c.errSave);
              }
            }}
            className="bg-white rounded-[4px] max-w-sm w-full p-5 border border-slate-300 shadow-2xl space-y-3 text-sm"
          >
            <h3 className="font-bold text-base text-[var(--ux4g-color-primary-800)]">{c.resetPwTitle}</h3>
            <p className="text-xs text-slate-600">{resetPwOfficer.name} (@{resetPwOfficer.username})</p>
            <div>
              <label className="block font-bold text-xs mb-1">{c.newPwLabel}</label>
              <input type="password" required minLength={6} autoComplete="new-password" value={newPasswordInput} onChange={(e) => setNewPasswordInput(e.target.value)} className="w-full min-h-[40px] px-3 py-1.5 border border-slate-300 rounded-[4px]" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setResetPwOfficer(null)} className="min-h-[40px] px-4 py-1.5 border border-slate-300 rounded-[4px] font-semibold cursor-pointer">{c.cancel}</button>
              <button type="submit" className="min-h-[40px] px-4 py-1.5 bg-amber-700 text-white rounded-[4px] font-semibold cursor-pointer">{c.resetPwBtn}</button>
            </div>
          </form>
        </div>
      )}
    </GovShell>
  );
}
