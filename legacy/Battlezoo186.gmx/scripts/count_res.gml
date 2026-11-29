var m = argument0
var current_team = m.team;
var my_res_max = 0;
var my_res_rate = ds_map_find_value(global.game_data_map,"res_rate");

m.planets_conquered = 0;
m.res_usage = 0;
m.res_supply = 0;

m.res_rate = my_res_rate


with obj_cube_2
{
    if team = current_team
    {
        m.planets_conquered += 1;
    }

}

with obj_planet_structure
{
    if team = current_team
    {
        if active && name != "generator"
        {
        
            m.res_rate += res_add/prod_factor;
    
        }
        
        
        if name != "generator"
        {
            m.res_usage += res_add;
        
        }
        
        if name = "generator"
        {
            m.res_supply += res_add;
            m.res_rate += res_add;
        }
  }
} 

with obj_planet_structure
{
    if team = current_team
    {
        if m.res_supply + (m.res_usage/2) < 0
        {
            active = false;  
            prod_factor = 2;    
            m.prod_state = 2;        
        }
        else if  m.res_supply + m.res_usage < 0          
        {
            active = true;
            prod_factor = 2;
            m.prod_state = 1;
        }
        else
        {
            active = true;
            prod_factor = 1;
            m.prod_state = 0;
        }
        
        m.prod_factor = prod_factor;
        
       
            
       
    }
} 

with m
{

    if res_current < 0
    {
        res_current = 0;
    }
}