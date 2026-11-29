"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Save, CheckCircle2, AlertCircle, Trash2, Plus } from "lucide-react";
import { Button } from "@/components/common/Button";
import { Input } from "@/components/common/Input";
import { Toggle } from "@/components/common/Toggle";
import Link from "next/link";
import { routes } from "@/lib/routes";
import { CONFIG_SECTIONS, type ConfigSectionId } from "@/lib/admin-config-sections";
import { Modal } from "@/components/common/Modal";
import { Select } from "@/components/common/Select";
import {
  updateStoreSettings,
  updateShippingSettings,
  inviteAdminUser,
  removeAdminUser,
  type StoreSettingsFormData,
  type ShippingSettingsFormData,
} from "@/lib/actions/settings";
import type { AdminStoreSettings, ShippingPaymentLinkSetting } from "@/lib/db/settings";
import type { AdminProfile } from "@/types";

function SectionCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-dark-surface rounded-2xl border border-dark-border p-6 space-y-4">
      <h2 className="text-sm font-bold text-dark-text">{title}</h2>
      {children}
    </div>
  );
}

const EMPTY_INVITE = { email: "", password: "", name: "", role: "manager" as "owner" | "manager" | "viewer" };

interface Props {
  initialSettings: AdminStoreSettings;
  initialAdmins: AdminProfile[];
  currentAdminId: string;
  section: ConfigSectionId;
}

export function ConfiguracoesClient({ initialSettings, initialAdmins, currentAdminId, section }: Props) {
  const router = useRouter();

  const [form, setForm] = useState<StoreSettingsFormData>({
    store_name: initialSettings.store_name,
    email: initialSettings.email ?? "",
    address: initialSettings.address ?? "",
    cnpj_cpf: initialSettings.cnpj_cpf ?? "",
    whatsapp_number: initialSettings.whatsapp_number,
    whatsapp_default_message: initialSettings.whatsapp_default_message,
    logo_url: initialSettings.logo_url ?? "",
    insurance_percentage: initialSettings.insurance_percentage,
    maintenance_mode: initialSettings.maintenance_mode,
  });

  const set = <K extends keyof StoreSettingsFormData>(key: K, value: StoreSettingsFormData[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saved, setSaved] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    setSaveError("");
    setSaved(false);
    const result = await updateStoreSettings(form);
    setSaving(false);
    if ("error" in result) {
      setSaveError(result.error);
    } else {
      setSaved(true);
      router.refresh();
      setTimeout(() => setSaved(false), 3000);
    }
  };

  // ── Frete — links de pagamento do envio + prazos de liberação ───────────
  const [shippingForm, setShippingForm] = useState<ShippingSettingsFormData>({
    shipping_payment_links: initialSettings.shipping_payment_links,
    shipping_link_delay_pix_hours: initialSettings.shipping_link_delay_pix_hours,
    shipping_link_delay_card_hours: initialSettings.shipping_link_delay_card_hours,
  });
  const [shippingSaving, setShippingSaving] = useState(false);
  const [shippingError, setShippingError] = useState("");
  const [shippingSaved, setShippingSaved] = useState(false);

  const addShippingLink = () => {
    if (shippingForm.shipping_payment_links.length >= 5) return;
    const newLink: ShippingPaymentLinkSetting = {
      id: `link-${Date.now()}`,
      label: "",
      url: "",
      is_active: true,
    };
    setShippingForm((prev) => ({ ...prev, shipping_payment_links: [...prev.shipping_payment_links, newLink] }));
  };

  const updateShippingLink = (id: string, patch: Partial<ShippingPaymentLinkSetting>) => {
    setShippingForm((prev) => ({
      ...prev,
      shipping_payment_links: prev.shipping_payment_links.map((l) => (l.id === id ? { ...l, ...patch } : l)),
    }));
  };

  const removeShippingLink = (id: string) => {
    setShippingForm((prev) => ({
      ...prev,
      shipping_payment_links: prev.shipping_payment_links.filter((l) => l.id !== id),
    }));
  };

  const handleSaveShipping = async () => {
    setShippingSaving(true);
    setShippingError("");
    setShippingSaved(false);
    const result = await updateShippingSettings(shippingForm);
    setShippingSaving(false);
    if ("error" in result) {
      setShippingError(result.error);
    } else {
      setShippingSaved(true);
      router.refresh();
      setTimeout(() => setShippingSaved(false), 3000);
    }
  };

  // ── Usuários administrativos ────────────────────────────────────────────
  const [inviteOpen, setInviteOpen] = useState(false);
  const [invite, setInvite] = useState(EMPTY_INVITE);
  const [inviteError, setInviteError] = useState("");
  const [inviting, setInviting] = useState(false);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviting(true);
    setInviteError("");
    const result = await inviteAdminUser(invite.email, invite.password, invite.name, invite.role);
    setInviting(false);
    if ("error" in result) {
      setInviteError(result.error);
      return;
    }
    setInviteOpen(false);
    setInvite(EMPTY_INVITE);
    router.refresh();
  };

  const handleRemove = async (admin: AdminProfile) => {
    if (!confirm(`Remover o acesso de "${admin.name}"? Esta ação não pode ser desfeita.`)) return;
    const result = await removeAdminUser(admin.id);
    if ("error" in result) alert(result.error);
    else router.refresh();
  };

  const meta = CONFIG_SECTIONS.find((s) => s.id === section) ?? CONFIG_SECTIONS[0];
  // Seções salvas pelo botão "Salvar alterações" (mesmo formulário da loja).
  const usesStoreForm = section === "loja" || section === "whatsapp" || section === "seguro" || section === "manutencao";

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <p className="text-xs font-semibold text-muted uppercase tracking-wider">Configurações</p>
          <h1 className="text-2xl font-bold text-dark-text mt-0.5">{meta.label}</h1>
          <p className="text-sm text-muted mt-1">{meta.description}</p>
        </div>
        {usesStoreForm && (
          <div className="flex items-center gap-3">
            {saved && (
              <span className="flex items-center gap-1.5 text-xs text-success">
                <CheckCircle2 size={14} /> Salvo
              </span>
            )}
            {saveError && (
              <span className="flex items-center gap-1.5 text-xs text-danger">
                <AlertCircle size={14} /> {saveError}
              </span>
            )}
            <Button variant="accent" leftIcon={<Save size={16} />} onClick={handleSave} isLoading={saving}>
              Salvar alterações
            </Button>
          </div>
        )}
      </div>

      {/* Subcategorias — atalho no celular (no computador ficam no menu lateral) */}
      <div className="lg:hidden flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        {CONFIG_SECTIONS.map((s) => (
          <Link
            key={s.id}
            href={`${routes.admin.configuracoes}?aba=${s.id}`}
            className={[
              "whitespace-nowrap px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors",
              s.id === section
                ? "bg-accent/15 border-accent/40 text-accent"
                : "border-dark-border text-muted hover:text-dark-text",
            ].join(" ")}
          >
            {s.label}
          </Link>
        ))}
      </div>

      {section === "loja" && (
        <SectionCard title="Informações da loja">
          <Input label="Nome da loja" value={form.store_name} onChange={(e) => set("store_name", e.target.value)} />
          <Input label="E-mail de contato" type="email" value={form.email} onChange={(e) => set("email", e.target.value)} />
          <Input label="Endereço" value={form.address} onChange={(e) => set("address", e.target.value)} />
          <Input label="CNPJ / CPF" placeholder="00.000.000/0001-00" value={form.cnpj_cpf} onChange={(e) => set("cnpj_cpf", e.target.value)} />
        </SectionCard>
      )}

      {section === "whatsapp" && (
        <SectionCard title="Número do WhatsApp">
          <Input
            label="Número (com DDI e DDD)"
            value={form.whatsapp_number}
            onChange={(e) => set("whatsapp_number", e.target.value)}
            placeholder="5511999999999"
          />
          <Input
            label="Mensagem padrão"
            value={form.whatsapp_default_message}
            onChange={(e) => set("whatsapp_default_message", e.target.value)}
          />
          <p className="text-xs text-muted">
            Usado no botão flutuante, em &quot;Atendimento&quot;, no rodapé, nos pedidos no cartão de crédito
            (o cliente cai nesse WhatsApp com o pedido pronto) e no &quot;Esqueci minha senha&quot;.
          </p>
        </SectionCard>
      )}

      {section === "manutencao" && (
        <SectionCard title="Modo de manutenção">
          <div className="flex items-center gap-4">
            <Toggle checked={form.maintenance_mode} onChange={(v) => set("maintenance_mode", v)} />
            <div>
              <p className="text-sm text-dark-text">Loja em manutenção</p>
              <p className="text-xs text-muted">Clientes verão uma página de manutenção em todo o site. O painel continua funcionando.</p>
            </div>
          </div>
        </SectionCard>
      )}

      {section === "seguro" && (
        <SectionCard title="Seguro da mercadoria">
          <div className="max-w-[160px]">
            <Input
              label="Porcentagem do seguro"
              type="number"
              min={0}
              max={100}
              step={0.1}
              rightIcon={<span className="text-xs">%</span>}
              className="[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              value={form.insurance_percentage}
              onChange={(e) => set("insurance_percentage", Number(e.target.value))}
            />
          </div>
          <p className="text-xs text-muted">
            Aplicada sobre o subtotal da compra quando o cliente ativa o seguro no carrinho —
            acréscimo de {form.insurance_percentage}% no valor final do pedido.
          </p>
        </SectionCard>
      )}

      {section === "frete" && (
        <div className="space-y-4">
          <SectionCard title="Links de pagamento do frete (Shopee)">
            <p className="text-sm text-muted leading-relaxed">
              Depois que o pagamento do pedido é confirmado, o sistema libera automaticamente pro
              cliente — na área &quot;Acompanhar Pedido&quot; — um destes links, sorteado entre os
              marcados como ativos. Cadastre até 5.
            </p>

            <div className="space-y-3">
              {shippingForm.shipping_payment_links.map((link, i) => (
                <div key={link.id} className="flex items-start gap-2 p-3 bg-dark-alt rounded-xl border border-dark-border">
                  <div className="flex-1 space-y-2">
                    <Input
                      label={`Nome do link ${i + 1}`}
                      placeholder="Ex: Frete Shopee — conta 1"
                      value={link.label}
                      onChange={(e) => updateShippingLink(link.id, { label: e.target.value })}
                    />
                    <Input
                      label="URL de pagamento"
                      placeholder="https://..."
                      value={link.url}
                      onChange={(e) => updateShippingLink(link.id, { url: e.target.value })}
                    />
                    <Toggle
                      size="sm"
                      checked={link.is_active}
                      onChange={(v) => updateShippingLink(link.id, { is_active: v })}
                      label={link.is_active ? "Ativo — entra no sorteio" : "Inativo — não entra no sorteio"}
                    />
                  </div>
                  <button
                    onClick={() => removeShippingLink(link.id)}
                    className="p-2 text-muted hover:text-danger transition-colors flex-shrink-0"
                    title="Remover link"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}

              {shippingForm.shipping_payment_links.length === 0 && (
                <p className="text-xs text-muted bg-dark-alt/60 rounded-xl px-3 py-2.5">
                  Nenhum link cadastrado ainda — sem pelo menos um link ativo, o sistema não consegue liberar o frete automaticamente.
                </p>
              )}
            </div>

            {shippingForm.shipping_payment_links.length < 5 && (
              <Button variant="outline" size="sm" leftIcon={<Plus size={14} />} onClick={addShippingLink}>
                Adicionar link
              </Button>
            )}
          </SectionCard>

          <SectionCard title="Horário de liberação">
            <p className="text-sm text-muted leading-relaxed">
              O link de pagamento do frete libera automaticamente pro cliente assim que o
              pagamento é confirmado, sempre dentro do nosso expediente — igual pra Pix e
              Cartão. Fora desse horário, libera assim que o próximo expediente abrir.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
              <div className="bg-dark-alt rounded-xl border border-dark-border p-3">
                <p className="text-xs text-muted">Segunda a sexta</p>
                <p className="font-semibold text-dark-text">9h às 16h</p>
              </div>
              <div className="bg-dark-alt rounded-xl border border-dark-border p-3">
                <p className="text-xs text-muted">Sábado</p>
                <p className="font-semibold text-dark-text">8h às 10h</p>
              </div>
              <div className="bg-dark-alt rounded-xl border border-dark-border p-3">
                <p className="text-xs text-muted">Domingo</p>
                <p className="font-semibold text-dark-text">Sem expedição</p>
              </div>
            </div>
            <p className="text-xs text-muted">
              Esse horário está fixo no código (src/lib/orders/shipping-link.ts) — não é
              editável por aqui. Fala com quem mantém o site se precisar mudar.
            </p>
          </SectionCard>

          <div className="flex items-center gap-3">
            {shippingSaved && (
              <span className="flex items-center gap-1.5 text-xs text-success">
                <CheckCircle2 size={14} /> Salvo
              </span>
            )}
            {shippingError && (
              <span className="flex items-center gap-1.5 text-xs text-danger">
                <AlertCircle size={14} /> {shippingError}
              </span>
            )}
            <Button variant="accent" leftIcon={<Save size={16} />} onClick={handleSaveShipping} isLoading={shippingSaving}>
              Salvar frete
            </Button>
          </div>
        </div>
      )}

      {section === "equipe" && (
        <SectionCard title="Usuários administrativos">
          <div className="space-y-3">
            {initialAdmins.map((admin) => (
              <div key={admin.id} className="flex items-center justify-between p-3 bg-dark-alt rounded-xl border border-dark-border">
                <div>
                  <p className="text-sm font-medium text-dark-text">
                    {admin.name}
                    {admin.is_hidden && (
                      <span className="ml-2 text-[10px] font-semibold uppercase tracking-wide text-muted border border-dark-border rounded px-1.5 py-0.5">
                        Oculto — só você vê
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-muted">{admin.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={[
                      "text-xs px-2 py-1 rounded-lg border",
                      admin.role === "viewer"
                        ? "bg-muted/10 text-muted border-dark-border-light"
                        : "bg-accent/10 text-accent border-accent/20",
                    ].join(" ")}
                  >
                    {admin.role === "owner"
                      ? "Administrador"
                      : admin.role === "viewer"
                        ? "Somente visualização"
                        : "Operador"}
                  </span>
                  {admin.id !== currentAdminId && (
                    <button
                      onClick={() => handleRemove(admin)}
                      className="p-1.5 text-muted hover:text-danger transition-colors rounded-lg hover:bg-danger/10"
                      aria-label="Remover usuário"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
          <Button variant="secondary" size="sm" onClick={() => setInviteOpen(true)}>
            + Convidar usuário
          </Button>
        </SectionCard>
      )}


      <Modal isOpen={inviteOpen} onClose={() => setInviteOpen(false)} title="Convidar usuário">
        <form onSubmit={handleInvite} className="space-y-4">
          <Input label="Nome" value={invite.name} onChange={(e) => setInvite((p) => ({ ...p, name: e.target.value }))} required />
          <Input label="E-mail" type="email" value={invite.email} onChange={(e) => setInvite((p) => ({ ...p, email: e.target.value }))} required />
          <Input label="Senha" type="password" value={invite.password} onChange={(e) => setInvite((p) => ({ ...p, password: e.target.value }))} required helper="Mínimo de 6 caracteres." />
          <Select
            label="Função"
            value={invite.role}
            onChange={(v) => setInvite((p) => ({ ...p, role: v as "owner" | "manager" | "viewer" }))}
            options={[
              { value: "manager", label: "Operador" },
              { value: "owner", label: "Administrador" },
              { value: "viewer", label: "Somente visualização" },
            ]}
          />
          {invite.role === "viewer" && (
            <p className="text-xs text-muted -mt-2">
              Essa conta consegue ver e navegar por todo o painel, mas nenhuma alteração
              (salvar, excluir, enviar imagem etc.) é aceita — bloqueado no servidor.
            </p>
          )}
          {inviteError && <p className="text-sm text-danger">{inviteError}</p>}
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="ghost" onClick={() => setInviteOpen(false)}>Cancelar</Button>
            <Button type="submit" variant="accent" isLoading={inviting}>Convidar</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
