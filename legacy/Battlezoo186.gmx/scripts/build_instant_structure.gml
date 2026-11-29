

var b_a = argument0
var b_x = argument1
var b_y = argument2
var b_p = argument3
var b_t = argument4
var b = argument5
  
var new_b = instance_create(b_x,b_y,obj_planet_structure);
    
new_b.my_a = b_a;
new_b.my_p = b_p;
new_b.team = b_t;
//res_current -= current_building_cost;
       
with new_b
{
    get_vars_b(self.id,b);
    init_structure(self.id);
    report_building_birth(self.id);
}