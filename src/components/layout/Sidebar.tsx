"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { LayoutDashboard, Timer, BookOpen, FileText, BarChart3, Settings, GraduationCap, Keyboard, PanelLeftClose, PanelLeftOpen } from "lucide-react"
import { cn } from "@/lib/utils"

const navItems = [
  { href: "/dashboard", icon: LayoutDashboard, label: "ダッシュボード" },
  { href: "/timer", icon: Timer, label: "タイマー" },
  { href: "/records", icon: BookOpen, label: "記録" },
  { href: "/materials", icon: FileText, label: "教材" },
  { href: "/analytics", icon: BarChart3, label: "分析" },
  { href: "/settings", icon: Settings, label: "設定" },
]

interface SidebarProps {
  /** 畳んでアイコンだけを表示する */
  collapsed: boolean
  onToggle: () => void
}

export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const pathname = usePathname()

  // 教材詳細ページかどうか判定（/materials/[id] の形式）
  const isMaterialDetailPage = pathname.startsWith("/materials/") && pathname !== "/materials/"

  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose
  const toggleLabel = collapsed ? "メニューを開く" : "メニューを畳む"

  return (
    <aside
      className={cn(
        "hidden md:flex flex-col border-r bg-card h-screen fixed left-0 top-0 transition-[width] duration-200",
        collapsed ? "w-16" : "w-64"
      )}
    >
      <div className={cn("flex items-center border-b", collapsed ? "flex-col gap-3 py-4" : "gap-2 p-6 pr-3")}>
        <GraduationCap className="h-8 w-8 shrink-0 text-primary" />
        {!collapsed && (
          <div className="flex-1 min-w-0">
            <h1 className="font-bold text-lg">USCPA学習管理</h1>
            <p className="text-xs text-muted-foreground">Study Tracker</p>
          </div>
        )}
        <button
          type="button"
          onClick={onToggle}
          title={toggleLabel}
          aria-label={toggleLabel}
          aria-expanded={!collapsed}
          className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-accent-foreground"
        >
          <ToggleIcon className="h-5 w-5" />
        </button>
      </div>

      <nav className={cn("flex-1", collapsed ? "p-2" : "p-4")}>
        <ul className="space-y-2">
          {navItems.map((item) => {
            const isActive = pathname === item.href
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  title={collapsed ? item.label : undefined}
                  aria-label={collapsed ? item.label : undefined}
                  className={cn(
                    "flex items-center rounded-lg py-3 transition-colors",
                    collapsed ? "justify-center px-0" : "gap-3 px-4",
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                  )}
                >
                  <item.icon className="h-5 w-5 shrink-0" />
                  {!collapsed && <span>{item.label}</span>}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>

      {/* 教材詳細ページのショートカット説明（畳んでいるときは出さない） */}
      {isMaterialDetailPage && !collapsed && (
        <div className="p-4 border-t">
          <div className="flex items-center gap-2 mb-2 text-muted-foreground">
            <Keyboard className="h-4 w-4" />
            <span className="text-xs font-medium">ショートカット</span>
          </div>
          <div className="space-y-1.5 text-xs text-muted-foreground">
            <div className="flex items-center justify-between">
              <kbd className="px-1.5 py-0.5 bg-muted rounded text-[10px] font-mono">←/→</kbd>
              <span>ページ移動</span>
            </div>
            <div className="flex items-center justify-between">
              <kbd className="px-1.5 py-0.5 bg-muted rounded text-[10px] font-mono">[ / ]</kbd>
              <span>縮小/拡大</span>
            </div>
            <div className="flex items-center justify-between">
              <kbd className="px-1.5 py-0.5 bg-muted rounded text-[10px] font-mono">Ctrl+S</kbd>
              <span>メモを保存</span>
            </div>
            <div className="flex items-center justify-between">
              <kbd className="px-1.5 py-0.5 bg-muted rounded text-[10px] font-mono">Space</kbd>
              <span>タイマー開始/停止</span>
            </div>
            <div className="flex items-center justify-between">
              <kbd className="px-1.5 py-0.5 bg-muted rounded text-[10px] font-mono">Q / Shift+Q</kbd>
              <span>問題数 +/-</span>
            </div>
            <div className="flex items-center justify-between">
              <kbd className="px-1.5 py-0.5 bg-muted rounded text-[10px] font-mono">A / Shift+A</kbd>
              <span>正解数 +/-</span>
            </div>
            <div className="flex items-center justify-between">
              <kbd className="px-1.5 py-0.5 bg-muted rounded text-[10px] font-mono">V</kbd>
              <span>回答あり/なし</span>
            </div>
          </div>
        </div>
      )}

      {!collapsed && (
        <div className="p-4 border-t">
          <p className="text-xs text-muted-foreground text-center">
            Powered by Notion API
          </p>
        </div>
      )}
    </aside>
  )
}
