"use client";

import { useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import * as Tabs from "@radix-ui/react-tabs";
import Menu from "lucide-react/dist/esm/icons/menu";
import X from "lucide-react/dist/esm/icons/x";
import Share2 from "lucide-react/dist/esm/icons/share-2";
import UsersRound from "lucide-react/dist/esm/icons/users-round";
import TriangleAlert from "lucide-react/dist/esm/icons/triangle-alert";
import HeartPulse from "lucide-react/dist/esm/icons/heart-pulse";
import FileText from "lucide-react/dist/esm/icons/file-text";
import Syringe from "lucide-react/dist/esm/icons/syringe";
import UserRoundPlus from "lucide-react/dist/esm/icons/user-round-plus";
import ClipboardList from "lucide-react/dist/esm/icons/clipboard-list";

import { Button } from "@/components/ui/button";

const SECTION_ICONS = {
  sharing: Share2, care: UsersRound, alerts: TriangleAlert, markers: HeartPulse,
  documents: FileText, vaccines: Syringe, registration: UserRoundPlus,
  consultations: ClipboardList,
};

export function ClinicalSectionNavigation({ sections, label = "Seções da saúde" }) {
  const [active, setActive] = useState(sections[0].id);
  const [open, setOpen] = useState(false);
  const triggerRef = useRef(null);
  const selectedFromDrawerRef = useRef(false);
  const selected = sections.find((section) => section.id === active) || sections[0];

  return (
    <Tabs.Root className="clinical-navigation" value={selected.id} onValueChange={setActive}>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Trigger asChild>
          <Button ref={triggerRef} className="clinical-navigation-mobile-trigger" type="button" variant="outline">
            <Menu aria-hidden="true" size={18} />
            {label}
            <span>{selected.label}</span>
          </Button>
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className="clinical-navigation-overlay" />
          <Dialog.Content
            className="clinical-navigation-drawer"
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              triggerRef.current?.focus();
              if (selectedFromDrawerRef.current) {
                triggerRef.current?.scrollIntoView({ block: "start" });
                selectedFromDrawerRef.current = false;
              }
            }}
          >
            <div className="clinical-navigation-drawer-header">
              <Dialog.Title>{label}</Dialog.Title>
              <Dialog.Close asChild>
                <Button type="button" variant="ghost" size="icon" aria-label="Fechar menu de seções">
                  <X aria-hidden="true" size={20} />
                </Button>
              </Dialog.Close>
            </div>
            <Dialog.Description className="clinical-navigation-drawer-description">
              Escolha uma seção para visualizar.
            </Dialog.Description>
            <div className="clinical-navigation-drawer-items">
              {sections.map((section) => {
                const Icon = SECTION_ICONS[section.id];
                return (
                  <Button
                    key={section.id}
                    type="button"
                    variant="ghost"
                    aria-current={section.id === selected.id ? "page" : undefined}
                    onClick={() => {
                      selectedFromDrawerRef.current = true;
                      setActive(section.id);
                      setOpen(false);
                    }}
                  >
                    {Icon ? <Icon aria-hidden="true" size={18} /> : null}
                    {section.label}
                  </Button>
                );
              })}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <Tabs.List className="clinical-navigation-tabs" aria-label={label}>
        {sections.map((section) => (
          <Tabs.Trigger key={section.id} value={section.id} className="clinical-navigation-tab">
            {section.label}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      <Tabs.Content
        key={selected.id}
        value={selected.id}
        className="clinical-navigation-panel"
        data-scrollable={selected.scrollable ? "true" : undefined}
        aria-label={selected.label}
        tabIndex={0}
      >
        {selected.content}
      </Tabs.Content>
    </Tabs.Root>
  );
}
