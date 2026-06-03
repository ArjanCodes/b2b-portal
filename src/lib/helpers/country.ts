export const euCountries = [
  "AT",
  "BE",
  "BG",
  "CY",
  "CZ",
  "DE",
  "DK",
  "EE",
  "ES",
  "FI",
  "FR",
  "GR",
  "HR",
  "HU",
  "IE",
  "IT",
  "LT",
  "LU",
  "LV",
  "MT",
  "NL",
  "PL",
  "PT",
  "RO",
  "SE",
  "SI",
  "SK",
];

export type TaxIdType =
  | "ae_trn"
  | "au_abn"
  | "au_arn"
  | "bg_uic"
  | "br_cnpj"
  | "br_cpf"
  | "ca_bn"
  | "ca_gst_hst"
  | "ca_pst_bc"
  | "ca_pst_mb"
  | "ca_pst_sk"
  | "ca_qst"
  | "ch_vat"
  | "cl_tin"
  | "eg_tin"
  | "es_cif"
  | "eu_oss_vat"
  | "eu_vat"
  | "gb_vat"
  | "ge_vat"
  | "hk_br"
  | "hu_tin"
  | "id_npwp"
  | "il_vat"
  | "in_gst"
  | "is_vat"
  | "jp_cn"
  | "jp_rn"
  | "jp_trn"
  | "ke_pin"
  | "kr_brn"
  | "li_uid"
  | "mx_rfc"
  | "my_frp"
  | "my_itn"
  | "my_sst"
  | "no_vat"
  | "nz_gst"
  | "ph_tin"
  | "ru_inn"
  | "ru_kpp"
  | "sa_vat"
  | "sg_gst"
  | "sg_uen"
  | "si_tin"
  | "th_vat"
  | "tr_tin"
  | "tw_vat"
  | "ua_vat"
  | "us_ein"
  | "za_vat";

export const countryTaxIdMap: Map<string, TaxIdType[]> = new Map([
  ["AE", ["ae_trn"]],
  ["AT", ["eu_vat"]],
  ["AU", ["au_abn", "au_arn"]],
  ["BE", ["eu_vat"]],
  ["BG", ["bg_uic"]],
  ["BR", ["br_cnpj", "br_cpf"]],
  [
    "CA",
    ["ca_bn", "ca_gst_hst", "ca_pst_bc", "ca_pst_mb", "ca_pst_sk", "ca_qst"],
  ],
  ["CH", ["ch_vat"]],
  ["CL", ["cl_tin"]],
  ["CY", ["eu_vat"]],
  ["CZ", ["eu_vat"]],
  ["DE", ["eu_vat"]],
  ["DK", ["eu_vat"]],
  ["EE", ["eu_vat"]],
  ["EG", ["eg_tin"]],
  ["ES", ["es_cif", "eu_vat"]],
  ["FI", ["eu_vat"]],
  ["FR", ["eu_vat"]],
  ["GB", ["gb_vat"]],
  ["GE", ["ge_vat"]],
  ["GR", ["eu_vat"]],
  ["HK", ["hk_br"]],
  ["HR", ["eu_vat"]],
  ["HU", ["eu_vat", "hu_tin"]],
  ["ID", ["id_npwp"]],
  ["IE", ["eu_vat"]],
  ["IL", ["il_vat"]],
  ["IN", ["in_gst"]],
  ["IS", ["is_vat"]],
  ["IT", ["eu_vat"]],
  ["JP", ["jp_cn", "jp_rn", "jp_trn"]],
  ["KE", ["ke_pin"]],
  ["KR", ["kr_brn"]],
  ["LI", ["li_uid"]],
  ["LT", ["eu_vat"]],
  ["LU", ["eu_vat"]],
  ["LV", ["eu_vat"]],
  ["MT", ["eu_vat"]],
  ["MX", ["mx_rfc"]],
  ["MY", ["my_frp", "my_itn", "my_sst"]],
  ["NL", ["eu_vat"]],
  ["NO", ["no_vat"]],
  ["NZ", ["nz_gst"]],
  ["PH", ["ph_tin"]],
  ["PL", ["eu_vat"]],
  ["PT", ["eu_vat"]],
  ["RO", ["eu_vat"]],
  ["RU", ["ru_inn", "ru_kpp"]],
  ["SA", ["sa_vat"]],
  ["SE", ["eu_vat"]],
  ["SG", ["sg_gst", "sg_uen"]],
  ["SI", ["eu_vat", "si_tin"]],
  ["SK", ["eu_vat"]],
  ["TH", ["th_vat"]],
  ["TR", ["tr_tin"]],
  ["TW", ["tw_vat"]],
  ["UA", ["ua_vat"]],
  ["US", ["us_ein"]],
  ["ZA", ["za_vat"]],
]);
