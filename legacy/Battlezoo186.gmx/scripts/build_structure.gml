var m = argument0
var b = argument1
var a = point_direction(m.current_pusher.x,m.current_pusher.y,m.x,m.y);
var p = m.current_pusher;

with m
{
    var closest_a = round(a/p.building_arc) * p.building_arc;
    var b_x = p.x + lengthdir_x(p.size/2,closest_a);
    var b_y = p.y + lengthdir_y(p.size/2,closest_a);
    
    var new_b = instance_create(b_x,b_y,obj_planet_structure);
        
    new_b.my_a = closest_a;
    new_b.my_p = current_pusher;
    new_b.team = team;
    res_current -= current_building_cost;
           
    with new_b
    {
        get_vars_b(self.id,b);
        init_structure(self.id);
        report_building_birth(self.id);
        
    }
   
    if global.replay = false
    {
        //create_replay_data(new_b);
    }
}