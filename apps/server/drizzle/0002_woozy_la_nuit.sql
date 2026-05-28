CREATE TABLE "equipment_template_upgrade_costs" (
	"equipment_template_id" integer NOT NULL,
	"upgrade_level" integer NOT NULL,
	"resource_type" "resource_types" NOT NULL,
	"amount" integer NOT NULL,
	CONSTRAINT "equipment_template_upgrade_costs_equipment_template_id_upgrade_level_resource_type_pk" PRIMARY KEY("equipment_template_id","upgrade_level","resource_type"),
	CONSTRAINT "equipment_template_upgrade_costs_level_bounds_chk" CHECK ("equipment_template_upgrade_costs"."upgrade_level" between 0 and 10),
	CONSTRAINT "equipment_template_upgrade_costs_amount_positive_chk" CHECK ("equipment_template_upgrade_costs"."amount" > 0)
);
--> statement-breakpoint
ALTER TABLE "equipment_template_upgrade_costs" ADD CONSTRAINT "equipment_template_upgrade_costs_equipment_template_id_equipment_templates_id_fk" FOREIGN KEY ("equipment_template_id") REFERENCES "public"."equipment_templates"("id") ON DELETE cascade ON UPDATE no action;