import {
  LayoutDashboard, Package, ClipboardList, PlusCircle, BookOpen,
  BarChart2, Settings, Warehouse, ArrowDownToLine, Users, CheckCircle, FileText, Percent,
  ClipboardCheck,
  Database,
  RotateCcw,
} from "lucide-react";
import type { Role } from "../types";

type NavItem = {
  icon: React.ElementType;
  label: string;
  labelSi: string;
  id: string;
  badge?: number;
};

const STAFF_REQUESTER_NAV = [
  { icon: FileText, label: "Reports", labelSi: "වාර්තා", id: "reports" },
  { icon: LayoutDashboard, label: "Dashboard", labelSi: "උපකරණ පුවරුව", id: "dashboard" },
  { icon: ClipboardList, label: "My Requests", labelSi: "මගේ ඉල්ලීම්", id: "requests" },
  { icon: PlusCircle, label: "New Request", labelSi: "නව ඉල්ලීම", id: "new" },
  { icon: Settings, label: "Settings", labelSi: "සැකසීම්", id: "settings" },
];

export const NAV_ITEMS: Record<Role, NavItem[]> = {
  ADMIN: [
    {
      id: "dashboard",
      label: "Dashboard",
      labelSi: "උපකරණ පුවරුව",
      icon: LayoutDashboard,
    },
    {
      id: "users",
      label: "User Management",
      labelSi: "පරිශීලක කළමනාකරණය",
      icon: Users,
    },
    { id: "commissioners", label: "Commissioner Accounts", labelSi: "කොමසාරිස් ගිණුම්", icon: Users },
    {
      id: "reports",
      label: "Reports",
      labelSi: "වාර්තා",
      icon: FileText,
    },
    { icon: Database, label: "Backups", labelSi: "උපස්ථ", id: "backups" },
    {
      id: "settings",
      label: "Settings",
      labelSi: "සැකසීම්",
      icon: Settings,
    },
  ],

  COMMISSIONER: [
    { icon: LayoutDashboard, label: "Dashboard", labelSi: "උපකරණ පුවරුව", id: "dashboard" },
    { icon: ClipboardList, label: "My Requests", labelSi: "මගේ ඉල්ලීම්", id: "requests" },
    { icon: CheckCircle, label: "Approve", labelSi: "අනුමත", id: "approve"},
    { icon: BarChart2, label: "Reports", labelSi: "වාර්තා", id: "reports" },
    { icon: Users, label: "User Verification", labelSi: "පරිශීලක කළමනාකරණය", id: "users" },
    { icon: Settings, label: "Settings", labelSi: "සැකසීම්", id: "settings" },
  ],
  ASSISTANT_COMMISSIONER: [
    { icon: LayoutDashboard, label: "Dashboard", labelSi: "උපකරණ පුවරුව", id: "dashboard" },
    { icon: ClipboardList, label: "My Requests", labelSi: "මගේ ඉල්ලීම්", id: "requests" },
    { icon: CheckCircle, label: "Approve", labelSi: "අනුමත", id: "approve"},
    { icon: BarChart2, label: "Reports", labelSi: "වාර්තා", id: "reports" },
    { icon: Users, label: "User Verification", labelSi: "පරිශීලක කළමනාකරණය", id: "users" },
    { icon: Settings, label: "Settings", labelSi: "සැකසීම්", id: "settings" },
  ],
  ASSISTANT_DIRECTOR: [
    { icon: LayoutDashboard, label: "Dashboard", labelSi: "උපකරණ පුවරුව", id: "dashboard" },
    { icon: ClipboardList, label: "My Requests", labelSi: "මගේ ඉල්ලීම්", id: "requests" },
    { icon: CheckCircle, label: "Approve", labelSi: "අනුමත", id: "approve" },
    { icon: BarChart2, label: "Reports", labelSi: "වාර්තා", id: "reports" },
    { icon: Users, label: "User Verification", labelSi: "පරිශීලක කළමනාකරණය", id: "users" },
    { icon: Settings, label: "Settings", labelSi: "සැකසීම්", id: "settings" },
  ],
  ACCOUNTANT: [
    { icon: LayoutDashboard, label: "Dashboard", labelSi: "උපකරණ පුවරුව", id: "dashboard" },
    { icon: ClipboardList, label: "My Requests", labelSi: "මගේ ඉල්ලීම්", id: "requests" },
    { icon: CheckCircle, label: "Approve", labelSi: "අනුමත", id: "approve"},
    { icon: Percent, label: "VAT Rate", labelSi: "VAT අනුපාතය", id: "vat-approve" },
    { icon: ClipboardCheck, label: "Item Updates", labelSi: "භාණ්ඩ යාවත්කාලීන", id: "item-updates" },
    { icon: BarChart2, label: "Reports", labelSi: "වාර්තා", id: "reports" },
    { icon: Settings, label: "Settings", labelSi: "සැකසීම්", id: "settings" },
  ],
  ADMINISTRATIVE_OFFICER: [
    { icon: LayoutDashboard, label: "Dashboard", labelSi: "උපකරණ පුවරුව", id: "dashboard" },
    { icon: ClipboardList, label: "My Requests", labelSi: "මගේ ඉල්ලීම්", id: "requests" },
    { icon: BookOpen, label: "Recommend", labelSi: "නිර්දේශ", id: "recommend"},
    { icon: CheckCircle, label: "Approve", labelSi: "අනුමත", id: "approve" },
    { icon: ClipboardCheck, label: "Item Updates", labelSi: "භාණ්ඩ යාවත්කාලීන", id: "item-updates" },
    { icon: BarChart2, label: "Reports", labelSi: "වාර්තා", id: "reports" },
    { icon: Settings, label: "Settings", labelSi: "සැකසීම්", id: "settings" },
  ],
  SECTION_HEAD: [
    { icon: FileText, label: "Reports", labelSi: "වාර්තා", id: "reports" },
    { icon: LayoutDashboard, label: "Dashboard", labelSi: "උපකරණ පුවරුව", id: "dashboard" },
    { icon: ClipboardList, label: "My Requests", labelSi: "මගේ ඉල්ලීම්", id: "requests" },
    { icon: PlusCircle, label: "New Request", labelSi: "නව ඉල්ලීම", id: "new" },
    { icon: BookOpen, label: "Recommend", labelSi: "නිර්දේශ", id: "recommend"},
    { icon: Settings, label: "Settings", labelSi: "සැකසීම්", id: "settings" },
  ],
  STORE_KEEPER: [
    { icon: LayoutDashboard, label: "Dashboard", labelSi: "උපකරණ පුවරුව", id: "dashboard" },
    { icon: ClipboardList, label: "My Requests", labelSi: "මගේ ඉල්ලීම්", id: "requests" },
    { icon: Package, label: "Issue Goods", labelSi: "භාණ්ඩ ගිලිහීම", id: "issue" },
    { icon: RotateCcw, label: "Equipment Returns", labelSi: "උපකරණ ආපසු ලබාගැනීම", id: "equipment-returns" },
    { icon: Warehouse, label: "Inventory", labelSi: "තොග ලැයිස්තුව", id: "inventory" },
    { icon: ArrowDownToLine, label: "Stock Receipts", labelSi: "ගබඩා රිසිට්", id: "receipts" },
    { icon: Percent, label: "VAT Rate", labelSi: "VAT අනුපාතය", id: "vat" },
    { icon: BarChart2, label: "Reports", labelSi: "වාර්තා", id: "reports" },
    { icon: Settings, label: "Settings", labelSi: "සැකසීම්", id: "settings" },
  ],
  DEVELOPMENT_OFFICER: [
    { icon: FileText, label: "Reports", labelSi: "වාර්තා", id: "reports" },
    { icon: LayoutDashboard, label: "Dashboard", labelSi: "උපකරණ පුවරුව", id: "dashboard" },
    { icon: ClipboardList, label: "My Requests", labelSi: "මගේ ඉල්ලීම්", id: "requests" },
    { icon: PlusCircle, label: "New Request", labelSi: "නව ඉල්ලීම", id: "new" },
    { icon: Settings, label: "Settings", labelSi: "සැකසීම්", id: "settings" },
  ],
  OFFICER: [
    { icon: FileText, label: "Reports", labelSi: "වාර්තා", id: "reports" },
    { icon: LayoutDashboard, label: "Dashboard", labelSi: "උපකරණ පුවරුව", id: "dashboard" },
    { icon: ClipboardList, label: "My Requests", labelSi: "මගේ ඉල්ලීම්", id: "requests" },
    { icon: PlusCircle, label: "New Request", labelSi: "නව ඉල්ලීම", id: "new" },
    { icon: Settings, label: "Settings", labelSi: "සැකසීම්", id: "settings" },
  ],
  INSTITUTION: [
    { icon: FileText, label: "Reports", labelSi: "වාර්තා", id: "reports" },
    { icon: LayoutDashboard, label: "Dashboard", labelSi: "උපකරණ පුවරුව", id: "dashboard" },
    { icon: ClipboardList, label: "My Requests", labelSi: "මගේ ඉල්ලීම්", id: "requests" },
    { icon: PlusCircle, label: "New Request", labelSi: "නව ඉල්ලීම", id: "new" },
    { icon: Settings, label: "Settings", labelSi: "සැකසීම්", id: "settings" },
  ],
  DIVISIONAL_SECRETARIAT: [
    { icon: FileText, label: "Reports", labelSi: "වාර්තා", id: "reports" },
    { icon: LayoutDashboard, label: "Dashboard", labelSi: "උපකරණ පුවරුව", id: "dashboard" },
    { icon: ClipboardList, label: "My Requests", labelSi: "මගේ ඉල්ලීම්", id: "requests" },
    { icon: PlusCircle, label: "New Request", labelSi: "නව ඉල්ලීම", id: "new" },
    { icon: Settings, label: "Settings", labelSi: "සැකසීම්", id: "settings" },
  ],
  MSO: STAFF_REQUESTER_NAV,
  OA: STAFF_REQUESTER_NAV,
  DRIVER: STAFF_REQUESTER_NAV,
  SSO: STAFF_REQUESTER_NAV,
  HQSSO: STAFF_REQUESTER_NAV,
  SPO: STAFF_REQUESTER_NAV,
};

Object.values(NAV_ITEMS).forEach((items) => {
  const reportIndex = items.findIndex((item) => item.id === "reports");
  const settingsIndex = items.findIndex((item) => item.id === "settings");
  if (reportIndex < 0 || settingsIndex < 0 || reportIndex === settingsIndex - 1) return;

  const [reportsItem] = items.splice(reportIndex, 1);
  const updatedSettingsIndex = items.findIndex((item) => item.id === "settings");
  items.splice(updatedSettingsIndex, 0, reportsItem);
});

export const SECTIONS_SS = ["Institutional", "Development", "Accounts"];
export const SECTIONS_PC = ["Institutional", "Development", "Probation"];
export const JOB_ROLES = [
  "Commissioner", "Assistant Commissioner", "Assistant Director",
  "Administrative Officer", "Accountant", "Section Head – Chief Clerk/Financial Assistant",
  "Development Officer", "Store Keeper", "Other Officer",
];
export const DISTRICTS = ["Galle", "Matara", "Hambantota"];
