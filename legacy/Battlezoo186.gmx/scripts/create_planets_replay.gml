
var planet = obj_cube_2
var p_string = ds_list_find_value(global.replay_data_list,1);
var building_circ = ds_map_find_value(global.game_data_map,"building_circ")

while string_pos("P",p_string) != 0
{
    
    var data_index_1 = string_pos("P",p_string);

    var data_index_2 = string_pos("p",p_string);
    var data_length = data_index_2 - data_index_1;
    
    var planet_data = string_copy(p_string,data_index_1 + 1,data_length - 1);
            
    p_string = string_delete(p_string,data_index_1,data_index_2)
    
    var data_index_x = string_pos(":",planet_data);
    var p_x = real(string_copy(planet_data,1,data_index_x));
    planet_data = string_delete(planet_data, 1,data_index_x);
    
    var data_index_y = string_pos(":",planet_data);
    var p_y = real(string_copy(planet_data,1,data_index_y));
    planet_data = string_delete(planet_data, 1,data_index_y);
    
    var p_s = real(planet_data);
    var max_building
    
    var p_mb = p_s * pi / building_circ;
    var p_ba = 360/p_mb;
    
    var new_p = instance_create(p_x,p_y,planet);
    new_p.size = p_s;
    new_p.max_building = p_mb;
    new_p.building_arc = p_ba; 
}

with planet
{
    init_planet(self.id);
}   