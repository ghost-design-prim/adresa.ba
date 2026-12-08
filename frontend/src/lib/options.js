export const LOC_OPTIONS = [
  { value: "any", label: "Sarajevo, sve opštine" },
  { value: "stari-grad", label: "Stari Grad" },
  { value: "centar", label: "Centar" },
  { value: "novo-sarajevo", label: "Novo Sarajevo" },
  { value: "novi-grad", label: "Novi Grad" },
  { value: "ilidza", label: "Ilidža" },
  { value: "vogosca", label: "Vogošća" },
];
export const PRICE_SALE = [
  { value: "any", label: "Bez ograničenja" },
  { value: "0-150000", label: "do 150.000 KM" },
  { value: "150000-250000", label: "150–250.000 KM" },
  { value: "250000-400000", label: "250–400.000 KM" },
  { value: "400000-99999999", label: "preko 400.000 KM" },
];
export const PRICE_RENT = [
  { value: "any", label: "Bez ograničenja" },
  { value: "0-600", label: "do 600 KM/mj" },
  { value: "600-1000", label: "600–1.000 KM/mj" },
  { value: "1000-1600", label: "1.000–1.600 KM/mj" },
  { value: "1600-99999999", label: "preko 1.600 KM/mj" },
];
export const TYPE_OPTIONS = [
  { value: "any", label: "Svi tipovi" },
  { value: "stan", label: "Stan" },
  { value: "kuca", label: "Kuća" },
  { value: "poslovni", label: "Poslovni prostor" },
];
export const MUN_OPTIONS = LOC_OPTIONS.slice(1);
export const DEAL_OPTIONS = [{ value: "prodaja", label: "Prodaja" }, { value: "najam", label: "Najam" }];
