"use client";

import React, { useState, useTransition } from "react";
import { Plus, Trash2, Users, CheckCircle2, AlertCircle, Save, Link2 } from "lucide-react";
import { Button } from "@/components/common/Button";
import { Input } from "@/components/common/Input";
import { Select } from "@/components/common/Select";
import { saveWhatsAppTeam } from "@/lib/actions/settings";
import { maskPhone } from "@/lib/utils";
import type { WhatsAppGroupLink, WhatsAppTeamMember } from "@/lib/db/settings";

const TAB_OPTIONS = [
  { value: "vendedoras", label: "Vendedoras" },
  { value: "gerencia", label: "Gerência" },
  { value: "site", label: "Resp. Site" },
];

// Quem aparece no botão flutuante do WhatsApp (tela de celular, igual Loja
// Ocampos): abas Vendedoras / Gerência / Resp. Site + grupos VIP.
export function WhatsAppTeamCard({ initialTeam, initialGroups }: { initialTeam: WhatsAppTeamMember[]; initialGroups: WhatsAppGroupLink[] }) {
  const toLocal = (p: string) => {
    const d = p.replace(/\D/g, "");
    return maskPhone(d.length > 11 && d.startsWith("55") ? d.slice(2) : d);
  };
  const [team, setTeam] = useState(initialTeam.map((m) => ({ ...m, phone: toLocal(m.phone) })));
  const [groups, setGroups] = useState(initialGroups);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  const setMember = (i: number, patch: Partial<WhatsAppTeamMember>) =>
    setTeam((prev) => prev.map((m, j) => (j === i ? { ...m, ...patch } : m)));
  const setGroup = (i: number, patch: Partial<WhatsAppGroupLink>) =>
    setGroups((prev) => prev.map((g, j) => (j === i ? { ...g, ...patch } : g)));

  const save = () =>
    start(async () => {
      setMsg(null);
      const res = await saveWhatsAppTeam({ team, groups });
      setMsg(res.error ? { ok: false, text: res.error } : { ok: true, text: "Salvo! O botão do site já mostra a equipe nova." });
    });

  return (
    <div className="bg-dark-surface rounded-2xl border border-dark-border p-6 space-y-6">
      <div>
        <h2 className="text-sm font-bold text-dark-text flex items-center gap-2"><Users size={16} className="text-accent" /> Botão do WhatsApp — equipe</h2>
        <p className="text-xs text-muted mt-1">
          O botão verde do site abre uma tela de celular com essas pessoas, separadas nas abas Vendedoras, Gerência e Resp. Site.
          A mesma pessoa pode estar em mais de uma aba (é só cadastrar de novo).
        </p>
      </div>

      <div className="space-y-3">
        {team.map((m, i) => (
          <div key={i} className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_1fr_150px_auto] gap-2 items-end p-3 rounded-xl bg-dark-alt border border-dark-border">
            <Input label="Nome" value={m.name} onChange={(e) => setMember(i, { name: e.target.value })} placeholder="Ex: Lilian" />
            <Input label="Função" value={m.role} onChange={(e) => setMember(i, { role: e.target.value })} placeholder="Ex: Vendedora" />
            <Input label="WhatsApp" value={m.phone} onChange={(e) => setMember(i, { phone: maskPhone(e.target.value) })} placeholder="(00) 00000-0000" maxLength={15} />
            <Select label="Aba" value={m.tab} onChange={(v) => setMember(i, { tab: v as WhatsAppTeamMember["tab"] })} options={TAB_OPTIONS} />
            <button type="button" onClick={() => setTeam((prev) => prev.filter((_, j) => j !== i))} aria-label="Remover" className="h-11 w-11 rounded-xl border border-dark-border flex items-center justify-center text-muted hover:text-danger hover:border-danger/40">
              <Trash2 size={16} />
            </button>
          </div>
        ))}
        <Button variant="secondary" size="sm" leftIcon={<Plus size={14} />} onClick={() => setTeam((prev) => [...prev, { name: "", role: "Vendedora", phone: "", tab: "vendedoras" }])}>
          Adicionar pessoa
        </Button>
      </div>

      <div className="space-y-3 pt-5 border-t border-dark-border">
        <div>
          <h3 className="text-sm font-bold text-dark-text flex items-center gap-2"><Link2 size={15} className="text-accent" /> Grupos VIP (opcional)</h3>
          <p className="text-xs text-muted mt-1">Com grupos cadastrados, o botão mostra "Grupos VIP" e "Fale com a gente". Sem grupos, abre direto na equipe.</p>
        </div>
        {groups.map((g, i) => (
          <div key={i} className="grid grid-cols-1 sm:grid-cols-[200px_1fr_auto] gap-2 items-end p-3 rounded-xl bg-dark-alt border border-dark-border">
            <Input label="Nome do grupo" value={g.label} onChange={(e) => setGroup(i, { label: e.target.value })} placeholder="Ex: Grupo VIP 1" />
            <Input label="Link de convite" value={g.inviteLink} onChange={(e) => setGroup(i, { inviteLink: e.target.value })} placeholder="https://chat.whatsapp.com/..." />
            <button type="button" onClick={() => setGroups((prev) => prev.filter((_, j) => j !== i))} aria-label="Remover" className="h-11 w-11 rounded-xl border border-dark-border flex items-center justify-center text-muted hover:text-danger hover:border-danger/40">
              <Trash2 size={16} />
            </button>
          </div>
        ))}
        <Button variant="secondary" size="sm" leftIcon={<Plus size={14} />} onClick={() => setGroups((prev) => [...prev, { label: "", inviteLink: "" }])}>
          Adicionar grupo
        </Button>
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <Button variant="accent" leftIcon={<Save size={16} />} onClick={save} isLoading={pending}>Salvar equipe e grupos</Button>
        {msg && (
          <span className={`flex items-center gap-1.5 text-xs ${msg.ok ? "text-success" : "text-danger"}`}>
            {msg.ok ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />} {msg.text}
          </span>
        )}
      </div>
    </div>
  );
}
